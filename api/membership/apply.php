<?php
declare(strict_types=1);
require __DIR__ . '/../_lib/bootstrap.php';

// Final membership submit: stores the application + receipt image, and for NEW members issues the
// next unique 12-digit number. Receipts are saved OUTSIDE the web folder (never publicly reachable).
const MAX_RECEIPT_BYTES = 8 * 1024 * 1024;
const RECEIPT_TYPES = ['image/jpeg' => 'jpg', 'image/png' => 'png', 'image/webp' => 'webp'];

guard_request(false);
$cfg = load_config();
$pdo = db($cfg);

$field = fn(string $k, int $max = 200): string => mb_substr(trim((string)($_POST[$k] ?? '')), 0, $max);
$savedPath = null;
try {
    rate_limit($pdo, $cfg);
    $mode = ($_POST['mode'] ?? '') === 'renew' ? 'renew' : 'new';
    $email = clean_email($_POST['email'] ?? null);
    $password = (string)($_POST['password'] ?? '');
    if ($mode === 'new' && (strlen($password) < 8 || strlen($password) > 72)) json_out(['error' => 'password_invalid'], 400);

    // --- receipt image ---
    $f = $_FILES['receipt'] ?? null;
    if (!$f || ($f['error'] ?? UPLOAD_ERR_NO_FILE) !== UPLOAD_ERR_OK || !is_uploaded_file($f['tmp_name'])) json_out(['error' => 'receipt_invalid'], 400);
    if ($f['size'] > MAX_RECEIPT_BYTES) json_out(['error' => 'receipt_too_large'], 413);
    $mime = (new finfo(FILEINFO_MIME_TYPE))->file($f['tmp_name']);
    if (!isset(RECEIPT_TYPES[$mime]) || @getimagesize($f['tmp_name']) === false) json_out(['error' => 'receipt_invalid'], 400);
    $dir = dirname($_SERVER['DOCUMENT_ROOT']) . '/membership-receipts';
    if (!is_dir($dir) && !mkdir($dir, 0750, true)) throw new RuntimeException('cannot create receipt dir');
    $receiptFile = date('Ymd-His') . '-' . bin2hex(random_bytes(6)) . '.' . RECEIPT_TYPES[$mime];
    $savedPath = $dir . '/' . $receiptFile;
    if (!move_uploaded_file($f['tmp_name'], $savedPath)) throw new RuntimeException('cannot save receipt');

    // --- membership number ---
    $pdo->beginTransaction();
    if ($mode === 'new') {
        $existing = $pdo->prepare(
            'SELECT u.password_hash, u.status AS account_status, u.membership_number,
                    r.name AS role, m.status AS membership_status
             FROM users u
             JOIN roles r ON r.id = u.role_id
             JOIN members m ON m.membership_number = u.membership_number
             WHERE u.email = ? LIMIT 1 FOR UPDATE'
        );
        $existing->execute([$email]);
        $existingUser = $existing->fetch(PDO::FETCH_ASSOC);

        if ($existingUser) {
            $canResubmit = $existingUser['role'] === 'member'
                && in_array($existingUser['account_status'], ['active', 'disabled'], true)
                && $existingUser['membership_status'] === 'pending'
                && password_verify($password, $existingUser['password_hash']);
            if ($canResubmit) {
                $declined = $pdo->prepare(
                    "SELECT 1 FROM applications
                     WHERE membership_number = ? AND mode = 'new' AND review_status = 'declined'
                     LIMIT 1"
                );
                $declined->execute([$existingUser['membership_number']]);
                $pending = $pdo->prepare(
                    "SELECT 1 FROM applications
                     WHERE membership_number = ? AND mode = 'new' AND review_status = 'pending'
                     LIMIT 1"
                );
                $pending->execute([$existingUser['membership_number']]);
                $canResubmit = (bool)$declined->fetchColumn() && !$pending->fetchColumn();
            }
            if (!$canResubmit) {
                $pdo->rollBack();
                @unlink($savedPath);
                json_out(['error' => 'account_exists'], 409);
            }
            $number = $existingUser['membership_number'];
        } else {
            $pdo->prepare("INSERT INTO members (email, status) VALUES (?, 'pending')")->execute([$email]);
            $id = (int)$pdo->lastInsertId();
            $number = str_pad((string)(100000000000 + $id), 12, '0', STR_PAD_LEFT);
            $pdo->prepare('UPDATE members SET membership_number = ? WHERE id = ?')->execute([$number, $id]);
            // Login account (role 1 = member); the password is stored only as a hash.
            try {
                $pdo->prepare("INSERT INTO users (email, password_hash, role_id, membership_number, status) VALUES (?, ?, 1, ?, 'disabled')")
                    ->execute([$email, password_hash($password, PASSWORD_DEFAULT), $number]);
            } catch (PDOException $dup) {
                if ($dup->getCode() === '23000') { $pdo->rollBack(); @unlink($savedPath); json_out(['error' => 'account_exists'], 409); }
                throw $dup;
            }
        }
    } else {
        $number = trim((string)($_POST['membershipNumber'] ?? ''));
        $st = $pdo->prepare("SELECT 1 FROM members WHERE membership_number = ? AND email = ? AND status = 'active' LIMIT 1");
        $st->execute([$number, $email]);
        if (!preg_match('/^[0-9]{12}$/', $number) || !$st->fetchColumn()) { $pdo->rollBack(); @unlink($savedPath); json_out(['error' => 'invalid_input'], 400); }
    }

    $pdo->prepare(
        'INSERT INTO applications (membership_number, mode, name, email, phone, postal, prefecture, address, plan, receipt_file)
         VALUES (?,?,?,?,?,?,?,?,?,?)'
    )->execute([$number, $mode, $field('name'), $email, $field('phone', 40), $field('postal', 12),
                $field('prefecture', 40), $field('address', 300), $field('plan', 60), $receiptFile]);
    $pdo->commit();

    json_out(['ok' => true, 'membershipNumber' => $mode === 'new' ? $number : '']);
} catch (Throwable $e) {
    if ($pdo->inTransaction()) $pdo->rollBack();
    if ($savedPath && is_file($savedPath)) @unlink($savedPath);
    error_log('membership apply failed: ' . $e->getMessage());
    json_out(['error' => 'verification_unavailable'], 500);
}
