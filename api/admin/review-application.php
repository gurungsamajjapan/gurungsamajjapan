<?php
declare(strict_types=1);
require __DIR__ . '/../_lib/bootstrap.php';
require __DIR__ . '/../_lib/mail.php';

$payload = guard_request();
$applicationId = filter_var($payload['applicationId'] ?? null, FILTER_VALIDATE_INT, ['options' => ['min_range' => 1]]);
$decision = $payload['decision'] ?? '';
if ($applicationId === false) json_out(['error' => 'invalid_input'], 400);
if (!in_array($decision, ['accept', 'decline'], true)) json_out(['error' => 'invalid_decision'], 400);

$cfg = load_config();
$pdo = db($cfg);
try {
    require_admin($pdo);
    $pdo->beginTransaction();

    $st = $pdo->prepare(
        'SELECT a.id, a.membership_number, a.mode, a.name, a.email, a.plan, a.review_status, m.status AS member_status
         FROM applications a
         JOIN members m ON m.membership_number = a.membership_number
         WHERE a.id = ? LIMIT 1 FOR UPDATE'
    );
    $st->execute([(int)$applicationId]);
    $application = $st->fetch(PDO::FETCH_ASSOC);
    if (!$application) {
        $pdo->rollBack();
        json_out(['error' => 'application_not_found'], 404);
    }
    if ($application['review_status'] !== 'pending') {
        $pdo->rollBack();
        json_out(['error' => 'application_already_reviewed'], 409);
    }

    $expiryAt = null;
    if ($decision === 'accept') {
        if (!in_array($application['plan'], ['general-3', 'general-6', 'life'], true)) {
            $pdo->rollBack();
            json_out(['error' => 'invalid_plan'], 422);
        }
        if (($application['mode'] === 'new' && $application['member_status'] !== 'pending')
            || ($application['mode'] === 'renew' && $application['member_status'] !== 'active')) {
            $pdo->rollBack();
            json_out(['error' => 'membership_state_changed'], 409);
        }

        $memberAccount = $pdo->prepare(
            "SELECT u.id
             FROM users u JOIN roles r ON r.id = u.role_id
             WHERE u.membership_number = ? AND r.name = 'member'
             LIMIT 1 FOR UPDATE"
        );
        $memberAccount->execute([$application['membership_number']]);
        if (!$memberAccount->fetchColumn()) {
            $pdo->rollBack();
            json_out(['error' => 'member_account_not_found'], 409);
        }

        if ($application['plan'] === 'life') {
            $pdo->prepare(
                "UPDATE members SET status = 'active', renewed_at = NOW(), expiry_at = NULL
                 WHERE membership_number = ?"
            )->execute([$application['membership_number']]);
        } else {
            $years = $application['plan'] === 'general-3' ? 3 : 6;
            $pdo->prepare(
                "UPDATE members
                 SET status = 'active', renewed_at = NOW(),
                     expiry_at = DATE_ADD(GREATEST(COALESCE(expiry_at, CURDATE()), CURDATE()), INTERVAL {$years} YEAR)
                 WHERE membership_number = ?"
            )->execute([$application['membership_number']]);
        }

        $pdo->prepare(
            "UPDATE users u JOIN roles r ON r.id = u.role_id
             SET u.status = 'active'
             WHERE u.membership_number = ? AND r.name = 'member'"
        )->execute([$application['membership_number']]);

        $expirySt = $pdo->prepare('SELECT expiry_at FROM members WHERE membership_number = ? LIMIT 1');
        $expirySt->execute([$application['membership_number']]);
        $fetchedExpiry = $expirySt->fetchColumn();
        $expiryAt = is_string($fetchedExpiry) ? $fetchedExpiry : null;
    }

    $reviewStatus = $decision === 'accept' ? 'accepted' : 'declined';
    $review = $pdo->prepare(
        'UPDATE applications
         SET review_status = ?, reviewed_at = NOW(), reviewed_by = ?
         WHERE id = ? AND review_status = \'pending\''
    );
    $review->execute([$reviewStatus, (int)$_SESSION['uid'], (int)$applicationId]);
    if ($review->rowCount() !== 1) {
        $pdo->rollBack();
        json_out(['error' => 'application_already_reviewed'], 409);
    }

    $pdo->commit();

    // Send confirmation email AFTER commit so a mail error never rolls back approval.
    $emailSent = null;
    if ($decision === 'accept') {
        $emailSent = false;
        try {
            $emailSent = send_membership_accepted_email($cfg, [
                'email' => $application['email'],
                'name' => $application['name'],
                'mode' => $application['mode'],
                'membershipNumber' => $application['membership_number'],
                'plan' => $application['plan'],
                'expiryAt' => $expiryAt,
            ]);
        } catch (Throwable $mailErr) {
            error_log('membership email exception: ' . $mailErr->getMessage());
        }
    }

    json_out(['ok' => true, 'reviewStatus' => $reviewStatus, 'emailSent' => $emailSent]);
} catch (Throwable $e) {
    if ($pdo->inTransaction()) $pdo->rollBack();
    error_log('admin application review failed: ' . $e->getMessage());
    json_out(['error' => 'application_review_unavailable'], 500);
}
