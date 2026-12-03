-- Post reports (#65). One row = `reporter_id` reported `post_id`; a user reports a post once
-- (UNIQUE), so a repeat is a no-op. Removing the post removes its reports (CASCADE); the record of
-- the removal lives in admin_actions. Only 'open' and 'dismissed' remain as states.
CREATE TABLE reports (
  id TEXT PRIMARY KEY,
  reporter_id TEXT NOT NULL REFERENCES users (id) ON DELETE CASCADE,
  post_id TEXT NOT NULL REFERENCES posts (id) ON DELETE CASCADE,
  reason TEXT NOT NULL CONSTRAINT reports_reason_check CHECK (reason IN ('spam', 'inappropriate', 'copyright', 'other')),
  status TEXT NOT NULL DEFAULT 'open' CONSTRAINT reports_status_check CHECK (status IN ('open', 'dismissed')),
  created_at INTEGER NOT NULL,
  resolved_at INTEGER
);
CREATE UNIQUE INDEX reports_reporter_id_post_id_unique ON reports (reporter_id, post_id);
CREATE INDEX reports_status_created_id_idx ON reports (status, created_at DESC, id DESC);
