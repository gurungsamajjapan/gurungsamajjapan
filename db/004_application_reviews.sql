-- Run once on existing databases after the membership and login tables are installed.
ALTER TABLE applications
  ADD COLUMN review_status ENUM('pending','accepted','declined') NOT NULL DEFAULT 'pending' AFTER receipt_file,
  ADD COLUMN reviewed_at DATETIME NULL AFTER review_status,
  ADD COLUMN reviewed_by BIGINT UNSIGNED NULL AFTER reviewed_at,
  ADD INDEX applications_review_status_idx (review_status, created_at);

-- Preserve known approvals when adding review tracking to an existing database.
UPDATE applications a
JOIN members m ON m.membership_number = a.membership_number
SET a.review_status = 'accepted',
    a.reviewed_at = COALESCE(m.renewed_at, m.created_at)
WHERE a.mode = 'new' AND m.status = 'active';

UPDATE applications a
JOIN members m ON m.membership_number = a.membership_number
SET a.review_status = 'accepted',
    a.reviewed_at = m.renewed_at
WHERE a.mode = 'renew'
  AND m.status = 'active'
  AND m.renewed_at IS NOT NULL
  AND a.created_at <= m.renewed_at;

-- Keep existing new applicants unable to log in until their application is accepted.
UPDATE users u
JOIN roles r ON r.id = u.role_id
JOIN members m ON m.membership_number = u.membership_number
JOIN applications a ON a.membership_number = m.membership_number
SET u.status = 'disabled'
WHERE r.name = 'member'
  AND a.mode = 'new'
  AND a.review_status = 'pending'
  AND m.status = 'pending';
