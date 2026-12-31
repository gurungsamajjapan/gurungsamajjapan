<?php
declare(strict_types=1);
require __DIR__ . '/../_lib/bootstrap.php';
require __DIR__ . '/../_lib/mail.php';

$payload = guard_request();
$cfg = load_config();
$pdo = db($cfg);
try {
    rate_limit($pdo, $cfg);
    $email = clean_email($payload['email'] ?? null);

    $st = $pdo->prepare("SELECT id, email FROM users WHERE email = ? AND status = 'active' LIMIT 1");
    $st->execute([$email]);
    $user = $st->fetch(PDO::FETCH_ASSOC);

    // Always respond with ok:true so callers cannot enumerate registered emails.
    if ($user) {
        $userId = (int)$user['id'];
        $token = bin2hex(random_bytes(32));
        $tokenHash = hash('sha256', $token);

        $pdo->beginTransaction();
        $pdo->prepare('UPDATE password_resets SET used_at = NOW() WHERE user_id = ? AND used_at IS NULL')
            ->execute([$userId]);
        $pdo->prepare(
            'INSERT INTO password_resets (user_id, token_hash, expires_at)
             VALUES (?, ?, DATE_ADD(NOW(), INTERVAL 30 MINUTE))'
        )->execute([$userId, $tokenHash]);
        $pdo->commit();

        $siteUrl = rtrim((string)($cfg['site_url'] ?? 'https://gurungsamajjapan.com'), '/');
        $resetUrl = $siteUrl . '/login.html?reset=' . urlencode($token);
        send_password_reset_email($cfg, (string)$user['email'], $resetUrl);
    }

    json_out(['ok' => true]);
} catch (Throwable $e) {
    if ($pdo->inTransaction()) $pdo->rollBack();
    error_log('forgot password failed: ' . $e->getMessage());
    json_out(['error' => 'reset_unavailable'], 500);
}
