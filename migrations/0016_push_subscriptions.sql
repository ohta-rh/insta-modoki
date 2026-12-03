-- Web Push subscriptions (#61): one row per browser endpoint. endpoint is unique, so a browser that
-- another person signs in on moves to that person (user_id is replaced on re-subscribe).
CREATE TABLE push_subscriptions (
  id TEXT PRIMARY KEY,
  user_id TEXT NOT NULL REFERENCES users (id) ON DELETE CASCADE,
  endpoint TEXT NOT NULL CONSTRAINT push_subscriptions_endpoint_check CHECK (length(endpoint) BETWEEN 1 AND 2048),
  p256dh TEXT NOT NULL CONSTRAINT push_subscriptions_p256dh_check CHECK (length(p256dh) = 87),
  auth TEXT NOT NULL CONSTRAINT push_subscriptions_auth_check CHECK (length(auth) = 22),
  created_at INTEGER NOT NULL
);
CREATE UNIQUE INDEX push_subscriptions_endpoint_unique ON push_subscriptions (endpoint);
CREATE INDEX push_subscriptions_user_id_idx ON push_subscriptions (user_id);
