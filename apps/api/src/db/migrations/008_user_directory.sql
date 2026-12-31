BEGIN;
ALTER TABLE users ADD COLUMN IF NOT EXISTS profile_archived_at timestamptz;
CREATE INDEX IF NOT EXISTS users_profile_archive_idx ON users(profile_archived_at);
COMMIT;
