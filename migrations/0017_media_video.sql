-- Reels (#53, optional): a post's media may be a video of at most 60 s. SQLite cannot change a
-- CHECK in place, so `media` is rebuilt: the same columns, constraints and index names, with
-- `media_type_check` allowing 'video' and the new `duration_ms` (NULL for a photo). No table
-- refers to `media`, so the copy breaks no foreign key.
PRAGMA defer_foreign_keys = ON;

CREATE TABLE media_new (
  id TEXT PRIMARY KEY NOT NULL,
  post_id TEXT NOT NULL REFERENCES posts (id) ON DELETE CASCADE,
  position INTEGER NOT NULL,
  type TEXT NOT NULL,
  storage_key TEXT NOT NULL,
  width INTEGER NOT NULL,
  height INTEGER NOT NULL,
  alt_text TEXT NOT NULL DEFAULT '',
  thumbhash TEXT NOT NULL,
  duration_ms INTEGER,
  CONSTRAINT media_post_id_position_unique UNIQUE (post_id, position),
  CONSTRAINT media_position_check CHECK (position BETWEEN 0 AND 9),
  CONSTRAINT media_type_check CHECK (type IN ('image', 'video')),
  CONSTRAINT media_width_check CHECK (width >= 1),
  CONSTRAINT media_height_check CHECK (height >= 1),
  CONSTRAINT media_alt_text_check CHECK (length(alt_text) <= 500),
  CONSTRAINT media_duration_ms_check CHECK ((type = 'video' AND duration_ms IS NOT NULL AND duration_ms BETWEEN 1 AND 60000) OR (type = 'image' AND duration_ms IS NULL))
);

INSERT INTO media_new (id, post_id, position, type, storage_key, width, height, alt_text, thumbhash)
  SELECT id, post_id, position, type, storage_key, width, height, alt_text, thumbhash FROM media;

DROP TABLE media;

ALTER TABLE media_new RENAME TO media;

CREATE UNIQUE INDEX media_storage_key_unique ON media (storage_key);
