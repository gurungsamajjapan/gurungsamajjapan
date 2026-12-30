<?php
declare(strict_types=1);
require __DIR__ . '/../_lib/bootstrap.php';

guard_request(false, 'GET');
$cfg = load_config();
$pdo = db($cfg);

try {
    require_admin($pdo);
    $id = filter_var($_GET['id'] ?? null, FILTER_VALIDATE_INT, ['options' => ['min_range' => 1]]);
    if ($id === false) json_out(['error' => 'invalid_input'], 400);

    $st = $pdo->prepare(
        "SELECT a.receipt_file
         FROM applications a
         JOIN members m ON m.membership_number = a.membership_number
         WHERE a.id = ?
           AND EXISTS (
             SELECT 1
             FROM users u JOIN roles r ON r.id = u.role_id
             WHERE u.membership_number = m.membership_number
               AND u.status = 'active' AND r.name = 'member'
           )
           AND (
             (a.mode = 'new' AND m.status = 'pending')
             OR
             (a.mode = 'renew' AND m.status = 'active'
              AND (m.renewed_at IS NULL OR a.created_at > m.renewed_at))
           )
         LIMIT 1"
    );
    $st->execute([(int)$id]);
    $receiptFile = $st->fetchColumn();
    if (!is_string($receiptFile)) json_out(['error' => 'receipt_not_found'], 404);
    if (!preg_match('/\A\d{8}-\d{6}-[a-f0-9]{12}\.(?:jpg|png|webp)\z/i', $receiptFile)) {
        error_log('admin receipt has an invalid stored filename');
        json_out(['error' => 'receipt_unavailable'], 500);
    }

    $path = dirname($_SERVER['DOCUMENT_ROOT']) . '/membership-receipts/' . $receiptFile;
    if (!is_file($path) || !is_readable($path)) json_out(['error' => 'receipt_not_found'], 404);

    $extension = strtolower(pathinfo($receiptFile, PATHINFO_EXTENSION));
    $mime = ['jpg' => 'image/jpeg', 'png' => 'image/png', 'webp' => 'image/webp'][$extension];
    header('Content-Type: ' . $mime);
    header('Content-Disposition: inline; filename="receipt-' . (int)$id . '.' . $extension . '"');
    header('Cache-Control: no-store');
    header('X-Content-Type-Options: nosniff');
    readfile($path);
} catch (Throwable $e) {
    error_log('admin receipt request failed: ' . $e->getMessage());
    json_out(['error' => 'receipt_unavailable'], 500);
}
