PRAGMA application_id = 1145195859;
PRAGMA user_version = 1;

CREATE TABLE migration_history (
    version INTEGER PRIMARY KEY CHECK (version = 1),
    source_revision TEXT NOT NULL,
    installed_at TEXT NOT NULL DEFAULT CURRENT_TIMESTAMP,
    setup_completed INTEGER NOT NULL CHECK (setup_completed IN (0, 1))
) STRICT;

CREATE TABLE users (
    id INTEGER PRIMARY KEY,
    name TEXT NOT NULL,
    email TEXT NOT NULL COLLATE NOCASE UNIQUE,
    password_format TEXT NOT NULL CHECK(password_format IN ('payload', 'argon2id')),
    hash TEXT NOT NULL CHECK(length(hash) > 0),
    salt TEXT,
    login_attempts INTEGER NOT NULL DEFAULT 0 CHECK(login_attempts >= 0),
    lock_until TEXT,
    suspended_at TEXT,
    two_factor_enabled INTEGER NOT NULL DEFAULT 0 CHECK(two_factor_enabled IN (0, 1)),
    two_factor_secret TEXT,
    two_factor_recovery_code_hashes TEXT NOT NULL DEFAULT '[]',
    two_factor_last_counter INTEGER,
    two_factor_failed_attempts INTEGER NOT NULL DEFAULT 0 CHECK(two_factor_failed_attempts >= 0),
    two_factor_locked_until TEXT,
    created_at TEXT NOT NULL,
    updated_at TEXT NOT NULL,
    CHECK (password_format <> 'payload' OR length(coalesce(salt,'')) > 0),
    CHECK (two_factor_enabled = 0 OR two_factor_secret IS NOT NULL)
) STRICT;

CREATE TABLE user_roles (
    id INTEGER PRIMARY KEY,
    user_id INTEGER NOT NULL REFERENCES users(id) ON DELETE CASCADE,
    position INTEGER NOT NULL,
    role TEXT NOT NULL CHECK(role IN ('owner', 'admin', 'operator', 'viewer')),
    UNIQUE(user_id, role)
) STRICT;
CREATE INDEX role_members ON user_roles(role, user_id);

CREATE TABLE sessions (
    token_digest BLOB PRIMARY KEY CHECK(length(token_digest) = 32),
    user_id INTEGER NOT NULL REFERENCES users(id) ON DELETE CASCADE,
    created_at INTEGER NOT NULL,
    expires_at INTEGER NOT NULL CHECK(expires_at > created_at),
    reauthenticated_at INTEGER
) STRICT;
CREATE INDEX sessions_by_user ON sessions(user_id);
CREATE INDEX sessions_by_expiry ON sessions(expires_at);

CREATE TABLE connections (
    id INTEGER PRIMARY KEY,
    public_id TEXT NOT NULL UNIQUE,
    name TEXT NOT NULL,
    engine TEXT NOT NULL CHECK(engine IN ('postgresql','mysql')),
    host TEXT NOT NULL CHECK(length(host) > 0),
    port INTEGER NOT NULL CHECK(port BETWEEN 1 AND 65535),
    maintenance_database TEXT NOT NULL,
    username TEXT NOT NULL,
    ssl_mode TEXT NOT NULL CHECK(ssl_mode IN ('disable','prefer','require','verify-full')),
    external_host TEXT,
    external_port INTEGER CHECK(external_port BETWEEN 1 AND 65535),
    external_ssl_mode TEXT CHECK(external_ssl_mode IN ('disable','prefer','require','verify-full')),
    created_by_id INTEGER NOT NULL REFERENCES users(id),
    created_at TEXT NOT NULL,
    updated_at TEXT NOT NULL,
    CHECK ((external_host IS NULL AND external_port IS NULL AND external_ssl_mode IS NULL) OR
          (external_host IS NOT NULL AND length(external_host)>0 AND external_port IS NOT NULL AND external_ssl_mode IS NOT NULL))
) STRICT;
CREATE INDEX connections_by_owner ON connections(created_by_id);

CREATE TABLE credential_envelopes (
    public_id TEXT PRIMARY KEY REFERENCES connections(public_id) ON DELETE CASCADE,
    envelope TEXT NOT NULL CHECK(substr(envelope,1,3) = 'v1.')
) STRICT;

CREATE TABLE access_profiles (
    id INTEGER PRIMARY KEY,
    name TEXT NOT NULL,
    code TEXT NOT NULL UNIQUE,
    engine TEXT NOT NULL CHECK(engine IN ('postgresql','mysql')),
    level TEXT NOT NULL CHECK(level IN ('connect','read','write','developer')),
    description TEXT NOT NULL,
    built_in INTEGER NOT NULL CHECK(built_in IN (0,1)),
    created_at TEXT NOT NULL,
    updated_at TEXT NOT NULL
) STRICT;

CREATE TABLE audit_events (
    id INTEGER PRIMARY KEY,
    request_id TEXT NOT NULL,
    action TEXT NOT NULL,
    outcome TEXT NOT NULL CHECK(outcome IN ('requested','succeeded','failed')),
    target TEXT NOT NULL,
    message TEXT,
    duration_ms REAL,
    actor_id INTEGER NOT NULL,
    connection_id INTEGER,
    created_at TEXT NOT NULL,
    updated_at TEXT NOT NULL
) STRICT;
CREATE INDEX audit_by_time ON audit_events(created_at, id);
CREATE INDEX audit_by_request ON audit_events(request_id, id);
CREATE INDEX audit_by_actor ON audit_events(actor_id, id);
CREATE INDEX audit_by_connection ON audit_events(connection_id, id);
