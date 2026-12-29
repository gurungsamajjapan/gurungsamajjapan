-- Existing rows are already confirmed members.
ALTER TABLE members ADD COLUMN status TEXT NOT NULL DEFAULT 'active'
  CHECK (status IN ('pending', 'active'));

-- Auto-increment source for new membership numbers (first number issued: 100000000001).
CREATE TABLE member_counter (
  id INTEGER PRIMARY KEY CHECK (id = 1),
  last INTEGER NOT NULL
);
INSERT INTO member_counter (id, last) VALUES (1, 100000000000);
