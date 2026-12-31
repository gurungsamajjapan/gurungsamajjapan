<?php
declare(strict_types=1);
require __DIR__ . '/../_lib/bootstrap.php';

$payload = guard_request();
$cfg = load_config();
$pdo = db($cfg);
try {
    rate_limit($pdo, $cfg);
    $token = is_string($payload['token'] ?? null) ? trim($payload['token']) : '';
    $password = is_string($payload['password'] ?? null) ? $payload['password'] : '';

    if (preg_match('/^[a-f0-9]{64}$/', $token) !== 1) json_out(['error' => 'invalid_token'], 400);
    if (strlen($password) < 8 || strlen($password) > 72) json_out(['error' => 'password_invalid'], 400);

    $tokenHash = hash('sha256', $token);
    $pdo->beginTransaction();

    $st = $pdo->prepare(
        "SELECT pr.id, pr.user_id
         FROM password_resets pr
         JOIN users u ON u.id = pr.user_id
         WHERE pr.token_hash = ?
           AND pr.used_at IS NULL
           AND pr.expires_at > NOW()
           AND u.status = 'active'
         LIMIT 1 FOR UPDATE"
    );
    $st->execute([$tokenHash]);
    $row = $st->fetch(PDO::FETCH_ASSOC);
    if (!$row) {
        $pdo->rollBack();
        json_out(['error' => 'invalid_or_expired_token'], 400);
    }

    $userId = (int)$row['user_id'];
    $pdo->prepare('UPDATE users SET password_hash = ? WHERE id = ?')
        ->execute([password_hash($password, PASSWORD_DEFAULT), $userId]);
    $pdo->prepare('UPDATE password_resets SET used_at = NOW() WHERE user_id = ? AND used_at IS NULL')
        ->execute([$userId]);
    $pdo->commit();

    json_out(['ok' => true]);
} catch (Throwable $e) {
    if ($pdo->inTransaction()) $pdo->rollBack();
    error_log('reset password failed: ' . $e->getMessage());
    json_out(['error' => 'reset_unavailable'], 500);
}
