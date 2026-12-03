-- Direct messages (#60). One conversation per pair of users (pair_key = the two user ids, the
-- smaller first, joined by ':'). The columns for photos (#62), shared posts and story replies (#63)
-- exist from the start, so those PBIs add no migration.
CREATE TABLE conversations (
  id TEXT PRIMARY KEY,
  pair_key TEXT NOT NULL,
  created_at INTEGER NOT NULL,
  last_message_at INTEGER
);
CREATE UNIQUE INDEX conversations_pair_key_unique ON conversations (pair_key);

CREATE TABLE conversation_members (
  conversation_id TEXT NOT NULL REFERENCES conversations (id) ON DELETE CASCADE,
  user_id TEXT NOT NULL REFERENCES users (id) ON DELETE CASCADE,
  last_read_at INTEGER,
  PRIMARY KEY (conversation_id, user_id)
);
CREATE INDEX conversation_members_user_conversation_idx ON conversation_members (user_id, conversation_id);

CREATE TABLE messages (
  id TEXT PRIMARY KEY,
  conversation_id TEXT NOT NULL REFERENCES conversations (id) ON DELETE CASCADE,
  sender_id TEXT NOT NULL REFERENCES users (id) ON DELETE CASCADE,
  kind TEXT NOT NULL,
  body TEXT NOT NULL DEFAULT '',
  media_key TEXT,
  media_width INTEGER,
  media_height INTEGER,
  media_thumbhash TEXT,
  post_id TEXT REFERENCES posts (id) ON DELETE SET NULL,
  story_id TEXT,
  client_request_id TEXT NOT NULL,
  created_at INTEGER NOT NULL,
  CONSTRAINT messages_kind_check CHECK (kind IN ('text', 'image', 'post', 'story_reply')),
  CONSTRAINT messages_body_check CHECK (
    length(body) <= 1000
    AND (kind NOT IN ('text', 'story_reply')
      OR length(trim(body, char(32, 9, 10, 11, 12, 13, 160, 12288))) >= 1)
  ),
  CONSTRAINT messages_media_size_check CHECK (
    (media_width IS NULL OR media_width BETWEEN 1 AND 2048)
    AND (media_height IS NULL OR media_height BETWEEN 1 AND 2048)
  ),
  CONSTRAINT messages_kind_fields_check CHECK (
    (kind = 'text' AND media_key IS NULL AND post_id IS NULL AND story_id IS NULL)
    OR (kind = 'image' AND media_key IS NOT NULL AND media_width IS NOT NULL
      AND media_height IS NOT NULL AND media_thumbhash IS NOT NULL AND body = '')
    OR (kind = 'post' AND media_key IS NULL AND body = '')
    OR (kind = 'story_reply' AND story_id IS NOT NULL)
  )
);
CREATE UNIQUE INDEX messages_sender_id_client_request_id_unique ON messages (sender_id, client_request_id);
CREATE UNIQUE INDEX messages_media_key_unique ON messages (media_key) WHERE media_key IS NOT NULL;
CREATE INDEX messages_conversation_created_id_idx ON messages (conversation_id, created_at DESC, id DESC);
