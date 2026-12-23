PRAGMA user_version = 2;

CREATE TABLE query_items (
    id TEXT PRIMARY KEY CHECK(length(id)=32 AND id NOT GLOB '*[^0-9a-f]*'),
    owner_id INTEGER NOT NULL REFERENCES users(id) ON DELETE CASCADE,
    kind TEXT NOT NULL CHECK(kind IN ('saved','history')),
    version INTEGER NOT NULL CHECK(version>=1),
    envelope TEXT NOT NULL CHECK(substr(envelope,1,3)='v1.' AND length(envelope)<=350000),
    created_at INTEGER NOT NULL CHECK(created_at>=0),
    updated_at INTEGER NOT NULL CHECK(updated_at>=created_at),
    expires_at INTEGER CHECK(expires_at>created_at),
    CHECK(kind='saved' OR expires_at IS NOT NULL)
) STRICT;
CREATE INDEX query_items_by_owner_kind ON query_items(owner_id,kind,updated_at DESC,id);
CREATE INDEX query_items_by_expiry ON query_items(expires_at);

CREATE TABLE query_preferences (
    owner_id INTEGER PRIMARY KEY REFERENCES users(id) ON DELETE CASCADE,
    history_enabled INTEGER NOT NULL DEFAULT 0 CHECK(history_enabled IN (0,1)),
    epoch INTEGER NOT NULL DEFAULT 0 CHECK(epoch>=0),
    retention_days INTEGER NOT NULL DEFAULT 7 CHECK(retention_days BETWEEN 1 AND 30)
) STRICT;
