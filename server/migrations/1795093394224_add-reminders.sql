-- Up Migration

ALTER TABLE status_history ADD COLUMN reminder_sent_at TIMESTAMPTZ;

ALTER TABLE users ADD COLUMN reminders_enabled BOOLEAN NOT NULL DEFAULT true;

-- Down Migration

ALTER TABLE users DROP COLUMN reminders_enabled;

ALTER TABLE status_history DROP COLUMN reminder_sent_at;
