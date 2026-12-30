-- Run once in phpMyAdmin (database u251853382_Membership) -> SQL tab.
CREATE TABLE IF NOT EXISTS members (
  id BIGINT UNSIGNED NOT NULL AUTO_INCREMENT PRIMARY KEY,
  membership_number CHAR(12) NULL UNIQUE,
  email VARCHAR(254) NOT NULL,
  status ENUM('pending','active') NOT NULL DEFAULT 'pending',
  renewed_at DATETIME NULL,          -- when payment was last approved
  expiry_at DATE NULL,               -- NULL = lifetime member (or not approved yet)
  created_at TIMESTAMP NOT NULL DEFAULT CURRENT_TIMESTAMP,
  INDEX members_email_idx (email)
) ENGINE=InnoDB DEFAULT CHARSET=utf8mb4 COLLATE=utf8mb4_unicode_ci;

CREATE TABLE IF NOT EXISTS verification_attempts (
  ip_hash CHAR(64) NOT NULL PRIMARY KEY,
  window_start INT UNSIGNED NOT NULL,
  attempts INT UNSIGNED NOT NULL
) ENGINE=InnoDB;

CREATE TABLE IF NOT EXISTS applications (
  id BIGINT UNSIGNED NOT NULL AUTO_INCREMENT PRIMARY KEY,
  membership_number CHAR(12) NOT NULL,
  mode ENUM('new','renew') NOT NULL,
  name VARCHAR(200) NOT NULL DEFAULT '',
  email VARCHAR(254) NOT NULL,
  phone VARCHAR(40) NOT NULL DEFAULT '',
  postal VARCHAR(12) NOT NULL DEFAULT '',
  prefecture VARCHAR(40) NOT NULL DEFAULT '',
  address VARCHAR(300) NOT NULL DEFAULT '',
  plan VARCHAR(60) NOT NULL DEFAULT '',
  receipt_file VARCHAR(80) NOT NULL,
  review_status ENUM('pending','accepted','declined') NOT NULL DEFAULT 'pending',
  reviewed_at DATETIME NULL,
  reviewed_by BIGINT UNSIGNED NULL,
  created_at TIMESTAMP NOT NULL DEFAULT CURRENT_TIMESTAMP,
  INDEX applications_number_idx (membership_number),
  INDEX applications_review_status_idx (review_status, created_at)
) ENGINE=InnoDB DEFAULT CHARSET=utf8mb4 COLLATE=utf8mb4_unicode_ci;
