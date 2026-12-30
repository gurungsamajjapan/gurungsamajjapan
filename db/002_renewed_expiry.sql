-- Run once in phpMyAdmin -> SQL tab (for the existing members table).
ALTER TABLE members
  ADD COLUMN renewed_at DATETIME NULL AFTER status,
  ADD COLUMN expiry_at DATE NULL AFTER renewed_at;

-- Approve a payment (run ONE of these, with the member's number):
-- 3-year plan (extends from today, or from the old expiry date if it is still in the future):
UPDATE members SET status='active', renewed_at=NOW(),
  expiry_at=DATE_ADD(GREATEST(COALESCE(expiry_at, CURDATE()), CURDATE()), INTERVAL 3 YEAR)
  WHERE membership_number='100000000001';
-- 6-year plan: same, with INTERVAL 6 YEAR
-- Lifetime plan (no expiry date):
UPDATE members SET status='active', renewed_at=NOW(), expiry_at=NULL
  WHERE membership_number='100000000001';
