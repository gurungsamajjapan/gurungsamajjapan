<?php
declare(strict_types=1);
require __DIR__ . '/../_lib/bootstrap.php';

guard_request();
start_session();
$_SESSION = [];
if (ini_get('session.use_cookies')) {
    $c = session_get_cookie_params();
    setcookie(session_name(), '', ['expires' => time() - 3600, 'path' => $c['path'], 'secure' => true, 'httponly' => true, 'samesite' => 'Strict']);
}
session_destroy();
json_out(['ok' => true]);
