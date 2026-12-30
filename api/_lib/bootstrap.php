<?php
// Shared helpers for the membership API. Database login lives OUTSIDE the web folder:
//   /home/<user>/domains/gurungsamajjapan.com/membership-config.php  (see db/README.md)
declare(strict_types=1);

const MAX_BODY_BYTES = 2048;
const MAX_ATTEMPTS = 10;       // per IP
const WINDOW_SECONDS = 60;
const ALLOWED_ORIGINS = [
    'https://gurungsamajjapan.com',
    'https://www.gurungsamajjapan.com',
    'http://localhost:8000',
];

function json_out(array $body, int $status = 200): never {
    http_response_code($status);
    header('Content-Type: application/json; charset=utf-8');
    header('Cache-Control: no-store');
    echo json_encode($body);
    exit;
}

function guard_request(bool $json = true, string $method = 'POST'): array {
    $origin = $_SERVER['HTTP_ORIGIN'] ?? '';
    // Same-origin requests from the site itself may omit Origin; cross-site ones must be allow-listed.
    if ($origin !== '') {
        if (!in_array($origin, ALLOWED_ORIGINS, true)) json_out(['error' => 'forbidden'], 403);
        header('Access-Control-Allow-Origin: ' . $origin);
        header('Vary: Origin');
        header('Access-Control-Allow-Methods: GET, POST, OPTIONS');
        header('Access-Control-Allow-Headers: Content-Type');
    }
    if (($_SERVER['REQUEST_METHOD'] ?? '') === 'OPTIONS') { http_response_code(204); exit; }
    if (($_SERVER['REQUEST_METHOD'] ?? '') !== $method) json_out(['error' => 'method_not_allowed'], 405);
    if (!$json) return []; // multipart/form-data: fields are in $_POST, files in $_FILES
    if (stripos($_SERVER['CONTENT_TYPE'] ?? '', 'application/json') !== 0) json_out(['error' => 'unsupported_media_type'], 415);
    $raw = file_get_contents('php://input', false, null, 0, MAX_BODY_BYTES + 1);
    if ($raw === false || strlen($raw) > MAX_BODY_BYTES) json_out(['error' => 'request_too_large'], 413);
    $payload = json_decode($raw, true);
    if (!is_array($payload)) json_out(['error' => 'invalid_json'], 400);
    return $payload;
}

function load_config(): array {
    $path = dirname($_SERVER['DOCUMENT_ROOT']) . '/membership-config.php';
    if (!is_file($path)) json_out(['error' => 'config_file_missing'], 503);
    $cfg = require $path;
    return is_array($cfg) ? $cfg : json_out(['error' => 'config_file_invalid'], 503);
}

function db(array $cfg): PDO {
    try {
        return new PDO(
            "mysql:host={$cfg['host']};dbname={$cfg['name']};charset=utf8mb4",
            $cfg['user'], $cfg['pass'],
            [PDO::ATTR_ERRMODE => PDO::ERRMODE_EXCEPTION, PDO::ATTR_EMULATE_PREPARES => false]
        );
    } catch (Throwable $e) {
        error_log('membership db connect failed: ' . $e->getMessage());
        // code 1045 = wrong user/password, 1049 = wrong database name, 2002 = wrong host
        json_out(['error' => 'db_connect_failed', 'code' => (int)$e->getCode()], 503);
    }
}

function rate_limit(PDO $pdo, array $cfg): void {
    $ipHash = hash_hmac('sha256', $_SERVER['REMOTE_ADDR'] ?? 'local', (string)($cfg['rate_secret'] ?? 'change-me'));
    $window = intdiv(time(), WINDOW_SECONDS);
    $pdo->prepare(
        'INSERT INTO verification_attempts (ip_hash, window_start, attempts) VALUES (?, ?, 1)
         ON DUPLICATE KEY UPDATE
           attempts = IF(window_start = VALUES(window_start), attempts + 1, 1),
           window_start = VALUES(window_start)'
    )->execute([$ipHash, $window]);
    $st = $pdo->prepare('SELECT attempts FROM verification_attempts WHERE ip_hash = ?');
    $st->execute([$ipHash]);
    if ((int)$st->fetchColumn() > MAX_ATTEMPTS) json_out(['error' => 'rate_limited'], 429);
}

function clean_email(mixed $v): string {
    $e = is_string($v) ? strtolower(trim($v)) : '';
    if ($e === '' || strlen($e) > 254 || !filter_var($e, FILTER_VALIDATE_EMAIL)) json_out(['error' => 'invalid_input'], 400);
    return $e;
}

// Login sessions: HttpOnly + Secure + SameSite=Strict cookie (the site calls these endpoints same-origin).
function start_session(): void {
    if (session_status() === PHP_SESSION_ACTIVE) return;
    session_name('gsj_session');
    session_set_cookie_params(['lifetime' => 0, 'path' => '/', 'secure' => true, 'httponly' => true, 'samesite' => 'Strict']);
    session_start();
}

function require_admin(PDO $pdo): void {
    start_session();
    if (empty($_SESSION['uid'])) json_out(['error' => 'not_logged_in'], 401);

    $st = $pdo->prepare(
        'SELECT u.status, r.name AS role
         FROM users u JOIN roles r ON r.id = u.role_id
         WHERE u.id = ? LIMIT 1'
    );
    $st->execute([(int)$_SESSION['uid']]);
    $user = $st->fetch(PDO::FETCH_ASSOC);
    if (!$user || $user['status'] !== 'active') {
        $_SESSION = [];
        session_destroy();
        json_out(['error' => 'not_logged_in'], 401);
    }
    if (!in_array($user['role'], ['admin', 'super_admin'], true)) {
        json_out(['error' => 'forbidden'], 403);
    }
}
