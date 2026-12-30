-- Run once in phpMyAdmin (database u251853382_Membership) -> SQL tab.
CREATE TABLE IF NOT EXISTS members (
  id BIGINT UNSIGNED NOT NULL AUTO_INCREMENT PRIMARY KEY,
  membership_number CHAR(12) NULL UNIQUE,
  email VARCHAR(254) NOT NULL,
  status ENUM('pending','active') NOT NULL DEFAULT 'pending',
  created_at TIMESTAMP NOT NULL DEFAULT CURRENT_TIMESTAMP,
  INDEX members_email_idx (email)
) ENGINE=InnoDB DEFAULT CHARSET=utf8mb4 COLLATE=utf8mb4_unicode_ci;

CREATE TABLE IF NOT EXISTS verification_attempts (
  ip_hash CHAR(64) NOT NULL PRIMARY KEY,
  window_start INT UNSIGNED NOT NULL,
  attempts INT UNSIGNED NOT NULL
) ENGINE=InnoDB;
