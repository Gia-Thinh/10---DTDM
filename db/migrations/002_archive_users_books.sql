-- Keep referenced identities and titles for loan and attendance history.
ALTER TABLE users ADD COLUMN deleted_at TEXT;
ALTER TABLE books ADD COLUMN deleted_at TEXT;
