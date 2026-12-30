<?php
declare(strict_types=1);
require __DIR__ . '/../_lib/bootstrap.php';

guard_request(false, 'GET');
$cfg = load_config();
$pdo = db($cfg);
try {
    require_admin($pdo);

    $members = $pdo->query(
        "SELECT m.membership_number, m.email, m.renewed_at, m.expiry_at,
                COALESCE(
                    (SELECT NULLIF(TRIM(a.name), '')
                     FROM applications a
                     WHERE a.membership_number = m.membership_number AND a.name <> ''
                     ORDER BY a.id ASC LIMIT 1),
                    ''
                ) AS name
         FROM members m
         WHERE m.status = 'active'
           AND EXISTS (
             SELECT 1
             FROM users u JOIN roles r ON r.id = u.role_id
             WHERE u.membership_number = m.membership_number
               AND u.status = 'active' AND r.name = 'member'
           )
         ORDER BY m.membership_number ASC"
    )->fetchAll(PDO::FETCH_ASSOC);

    $pending = $pdo->query(
        "SELECT a.id AS application_id, a.membership_number, a.mode, a.name, a.email, a.plan, a.created_at
         FROM applications a
         JOIN members m ON m.membership_number = a.membership_number
        WHERE EXISTS (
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
         ORDER BY a.created_at DESC, a.id DESC"
    )->fetchAll(PDO::FETCH_ASSOC);

    json_out(['ok' => true, 'members' => $members, 'pending' => $pending]);
} catch (Throwable $e) {
    error_log('admin member list failed: ' . $e->getMessage());
    json_out(['error' => 'member_list_unavailable'], 500);
}
