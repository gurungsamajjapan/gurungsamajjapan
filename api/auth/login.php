<?php
declare(strict_types=1);
require __DIR__ . '/../_lib/bootstrap.php';

$payload = guard_request();
$cfg = load_config();
$pdo = db($cfg);
try {
    rate_limit($pdo, $cfg);
    $email = clean_email($payload['email'] ?? null);
    $password = is_string($payload['password'] ?? null) ? $payload['password'] : '';
    if ($password === '' || strlen($password) > 72) json_out(['error' => 'invalid_credentials'], 401);

    $st = $pdo->prepare('SELECT u.id, u.email, u.password_hash, u.membership_number, u.status, r.name AS role
                         FROM users u JOIN roles r ON r.id = u.role_id WHERE u.email = ? LIMIT 1');
    $st->execute([$email]);
    $u = $st->fetch(PDO::FETCH_ASSOC);
    // always run one hash check so "no such email" and "wrong password" take the same time
    $hash = $u['password_hash'] ?? password_hash('not-a-real-password', PASSWORD_DEFAULT);
    $ok = password_verify($password, $hash) && $u && $u['status'] === 'active';
    if (!$ok) json_out(['error' => 'invalid_credentials'], 401);

    start_session();
    session_regenerate_id(true);
    $_SESSION['uid'] = (int)$u['id'];
    $pdo->prepare('UPDATE users SET last_login_at = NOW() WHERE id = ?')->execute([$u['id']]);
    json_out(['ok' => true, 'role' => $u['role'], 'email' => $u['email']]);
} catch (Throwable $e) {
    error_log('login failed: ' . $e->getMessage());
    json_out(['error' => 'verification_unavailable'], 500);
}
