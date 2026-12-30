<?php
declare(strict_types=1);
require __DIR__ . '/../_lib/bootstrap.php';

// Issues the next unique, auto-incrementing 12-digit number (first one: 100000000001).
// The row starts as 'pending' and only becomes usable for renewals once an admin sets status = 'active'.
$payload = guard_request();
$cfg = load_config();
$pdo = db($cfg);
try {
    rate_limit($pdo, $cfg);
    $email = clean_email($payload['email'] ?? null);

    $pdo->beginTransaction();
    // AUTO_INCREMENT id guarantees uniqueness even with simultaneous applicants.
    $pdo->prepare("INSERT INTO members (email, status) VALUES (?, 'pending')")->execute([$email]);
    $id = (int)$pdo->lastInsertId();
    $number = str_pad((string)(100000000000 + $id), 12, '0', STR_PAD_LEFT);
    $pdo->prepare('UPDATE members SET membership_number = ? WHERE id = ?')->execute([$number, $id]);
    $pdo->commit();

    json_out(['membershipNumber' => $number]);
} catch (Throwable $e) {
    if ($pdo->inTransaction()) $pdo->rollBack();
    error_log('membership register failed: ' . $e->getMessage());
    json_out(['error' => 'verification_unavailable'], 500);
}
