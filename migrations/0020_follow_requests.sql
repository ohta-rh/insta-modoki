-- Follow requests (#66). One row = `requester_id` asked to follow the private account `target_id`
-- and has not been answered. Approving moves the row into `follows`; refusing or withdrawing
-- deletes it. No row can request oneself.
CREATE TABLE follow_requests (
  requester_id TEXT NOT NULL REFERENCES users (id) ON DELETE CASCADE,
  target_id TEXT NOT NULL REFERENCES users (id) ON DELETE CASCADE,
  created_at INTEGER NOT NULL,
  PRIMARY KEY (requester_id, target_id),
  CONSTRAINT follow_requests_requester_id_check CHECK (requester_id <> target_id)
);
CREATE INDEX follow_requests_target_created_idx
  ON follow_requests (target_id, created_at DESC, requester_id DESC);
