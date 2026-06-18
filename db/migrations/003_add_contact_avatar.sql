ALTER TABLE contacts ADD COLUMN avatar_data BLOB;
ALTER TABLE contacts ADD COLUMN avatar_mime TEXT;
ALTER TABLE contacts ADD COLUMN avatar_version INTEGER NOT NULL DEFAULT 0;
