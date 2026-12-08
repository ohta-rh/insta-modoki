-- Blocks (#64). One row = `blocker_id` blocked `blocked_id`; a block hides both from each other
-- (ADR-0081). No row can block oneself.
CREATE TABLE blocks (
  blocker_id TEXT NOT NULL REFERENCES users (id) ON DELETE CASCADE,
  blocked_id TEXT NOT NULL REFERENCES users (id) ON DELETE CASCADE,
  created_at INTEGER NOT NULL,
  PRIMARY KEY (blocker_id, blocked_id),
  CONSTRAINT blocks_blocker_id_check CHECK (blocker_id <> blocked_id)
);
CREATE INDEX blocks_blocked_blocker_idx ON blocks (blocked_id, blocker_id);
CREATE INDEX blocks_blocker_created_idx ON blocks (blocker_id, created_at DESC, blocked_id DESC);
