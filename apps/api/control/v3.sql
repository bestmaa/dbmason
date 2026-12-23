PRAGMA user_version = 3;

CREATE TABLE workspace_locations (
    owner_id INTEGER NOT NULL REFERENCES users(id) ON DELETE CASCADE,
    connection_id TEXT NOT NULL REFERENCES connections(public_id) ON DELETE CASCADE,
    revision TEXT NOT NULL CHECK(length(revision)=64 AND length(CAST(revision AS BLOB))=64 AND revision NOT GLOB '*[^0-9a-f]*'),
    database_name TEXT NOT NULL CHECK(length(database_name) BETWEEN 1 AND 64 AND instr(database_name,char(0))=0),
    favorite INTEGER NOT NULL DEFAULT 0 CHECK(favorite IN (0,1)),
    recent_at INTEGER CHECK(recent_at>=0),
    PRIMARY KEY(owner_id,connection_id,revision,database_name),
    CHECK(favorite=1 OR recent_at IS NOT NULL)
) STRICT;
CREATE INDEX workspace_locations_by_recent ON workspace_locations(owner_id,recent_at DESC);

CREATE TABLE workspace_location_preferences (
    owner_id INTEGER PRIMARY KEY REFERENCES users(id) ON DELETE CASCADE,
    epoch INTEGER NOT NULL DEFAULT 0 CHECK(epoch>=0)
) STRICT;
