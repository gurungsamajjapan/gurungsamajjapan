<?php
declare(strict_types=1);
require __DIR__ . '/../_lib/bootstrap.php';

$payload = guard_request();
$cfg = load_config();
$pdo = db($cfg);
try {
    rate_limit($pdo, $cfg);
    $number = is_string($payload['membershipNumber'] ?? null) ? trim($payload['membershipNumber']) : '';
    $email = clean_email($payload['email'] ?? null);
    if (!preg_match('/^[0-9]{12}$/', $number)) json_out(['error' => 'invalid_input'], 400);

    $st = $pdo->prepare("SELECT 1 FROM members WHERE membership_number = ? AND email = ? AND status = 'active' LIMIT 1");
    $st->execute([$number, $email]);
    json_out(['verified' => (bool)$st->fetchColumn()]);
} catch (Throwable $e) {
    error_log('membership verify failed: ' . $e->getMessage());
    json_out(['error' => 'verification_unavailable'], 500);
}
