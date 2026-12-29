-- TEST ONLY: a dummy member for trying out "सदस्यता नवीकरण" (membership renewal).
--   membership number: 222222222222
--   email:             222@gmail.com
--
-- Add it:     wrangler d1 execute gurungsamaj-members --local  --file=seeds/dummy-member.sql
--             (use --remote instead of --local only for a throw-away test database)
-- Remove it:  wrangler d1 execute gurungsamaj-members --remote --command "DELETE FROM members WHERE membership_number = '222222222222'"
--
-- Do NOT leave this row in the live database: this file is public in the repository, so anyone
-- could use these details to pass the renewal check. Never put real members' details in git.
INSERT OR IGNORE INTO members (membership_number, email)
VALUES ('222222222222', '222@gmail.com');
