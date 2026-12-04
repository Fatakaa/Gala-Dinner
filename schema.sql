-- ONEderland Gala 2026 Voice Guestbook
-- Apply only if the table does not already exist. Existing table was created in D1.
CREATE TABLE IF NOT EXISTS recordings (
  id TEXT PRIMARY KEY,
  album_id TEXT NOT NULL CHECK (album_id IN ('exp', 'sec', 'new', 'bhd')),
  question_index INTEGER NOT NULL DEFAULT 0,
  participant_label TEXT,
  participant_name TEXT,
  is_anonymous INTEGER NOT NULL DEFAULT 0 CHECK (is_anonymous IN (0, 1)),
  recipient_name TEXT,
  duration_seconds INTEGER NOT NULL DEFAULT 0,
  audio_key TEXT,
  mime_type TEXT,
  file_size_bytes INTEGER,
  is_demo INTEGER NOT NULL DEFAULT 0 CHECK (is_demo IN (0, 1)),
  created_at TEXT NOT NULL DEFAULT (strftime('%Y-%m-%dT%H:%M:%fZ', 'now'))
);
CREATE INDEX IF NOT EXISTS idx_recordings_album ON recordings(album_id);
CREATE INDEX IF NOT EXISTS idx_recordings_participant ON recordings(participant_label);
CREATE INDEX IF NOT EXISTS idx_recordings_recipient ON recordings(recipient_name);
CREATE INDEX IF NOT EXISTS idx_recordings_created ON recordings(created_at);
