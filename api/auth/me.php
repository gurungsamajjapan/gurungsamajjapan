<?php
declare(strict_types=1);
require __DIR__ . '/../_lib/bootstrap.php';

guard_request(false, 'GET');
start_session();
if (empty($_SESSION['uid'])) json_out(['error' => 'not_logged_in'], 401);
$cfg = load_config();
$pdo = db($cfg);
try {
    $st = $pdo->prepare('SELECT u.email, u.membership_number, u.status AS account_status, r.name AS role,
                                m.status AS membership_status, m.renewed_at, m.expiry_at,
                                (SELECT a.name FROM applications a WHERE a.membership_number = u.membership_number AND CHAR_LENGTH(a.name) > 0 ORDER BY a.id LIMIT 1) AS full_name
                         FROM users u JOIN roles r ON r.id = u.role_id
                         LEFT JOIN members m ON m.membership_number = u.membership_number
                         WHERE u.id = ? LIMIT 1');
    $st->execute([$_SESSION['uid']]);
    $u = $st->fetch(PDO::FETCH_ASSOC);
    if (!$u || $u['account_status'] !== 'active') { $_SESSION = []; session_destroy(); json_out(['error' => 'not_logged_in'], 401); }
    $full = trim((string)($u['full_name'] ?? ''));
    unset($u['full_name']);
    $u['first_name'] = $full !== '' ? (preg_split('/\s+/u', $full)[0] ?? '') : '';
    json_out(['ok' => true] + $u);
} catch (Throwable $e) {
    error_log('me failed: ' . $e->getMessage());
    json_out(['error' => 'verification_unavailable'], 500);
}
