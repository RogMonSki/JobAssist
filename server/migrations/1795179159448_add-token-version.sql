-- Up Migration

ALTER TABLE users ADD COLUMN token_version INTEGER NOT NULL DEFAULT 0;

-- Down Migration

ALTER TABLE users DROP COLUMN token_version;
