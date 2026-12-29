CREATE TABLE members (
  membership_number TEXT PRIMARY KEY NOT NULL
    CHECK (length(membership_number) = 12 AND membership_number NOT GLOB '*[^0-9]*'),
  email TEXT NOT NULL COLLATE NOCASE,
  created_at TEXT NOT NULL DEFAULT CURRENT_TIMESTAMP
);

CREATE INDEX members_email_idx ON members(email);

CREATE TABLE verification_attempts (
  ip_hash TEXT PRIMARY KEY NOT NULL,
  window_start INTEGER NOT NULL,
  attempts INTEGER NOT NULL
);
