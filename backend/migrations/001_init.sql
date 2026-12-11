-- Schema đợt 1 cho Kallo: mọi bảng đều có tenant_id để sẵn sàng mở rộng multi-tenant.

CREATE TABLE IF NOT EXISTS tenants (
    id         TEXT PRIMARY KEY,
    name       TEXT NOT NULL,
    created_at TIMESTAMPTZ NOT NULL DEFAULT NOW()
);

CREATE TABLE IF NOT EXISTS users (
    id            TEXT PRIMARY KEY,
    tenant_id     TEXT NOT NULL REFERENCES tenants(id),
    email         TEXT NOT NULL UNIQUE,
    password_hash TEXT NOT NULL,
    role          TEXT NOT NULL CHECK (role IN ('admin', 'supervisor', 'agent')),
    created_at    TIMESTAMPTZ NOT NULL DEFAULT NOW()
);

CREATE TABLE IF NOT EXISTS agents (
    id         TEXT PRIMARY KEY,
    tenant_id  TEXT NOT NULL REFERENCES tenants(id),
    user_id    TEXT REFERENCES users(id),
    name       TEXT NOT NULL,
    extension  TEXT NOT NULL,
    status     TEXT NOT NULL DEFAULT 'offline',
    created_at TIMESTAMPTZ NOT NULL DEFAULT NOW()
);

CREATE TABLE IF NOT EXISTS extensions (
    id           TEXT PRIMARY KEY,
    tenant_id    TEXT NOT NULL REFERENCES tenants(id),
    number       TEXT NOT NULL,
    display_name TEXT NOT NULL,
    password     TEXT NOT NULL,
    active       BOOLEAN NOT NULL DEFAULT TRUE,
    created_at   TIMESTAMPTZ NOT NULL DEFAULT NOW(),
    UNIQUE (tenant_id, number)
);

CREATE TABLE IF NOT EXISTS queues (
    id         TEXT PRIMARY KEY,
    tenant_id  TEXT NOT NULL REFERENCES tenants(id),
    name       TEXT NOT NULL,
    strategy   TEXT NOT NULL DEFAULT 'leastrecent',
    created_at TIMESTAMPTZ NOT NULL DEFAULT NOW(),
    UNIQUE (tenant_id, name)
);

CREATE TABLE IF NOT EXISTS queue_members (
    queue_id   TEXT NOT NULL REFERENCES queues(id) ON DELETE CASCADE,
    tenant_id  TEXT NOT NULL REFERENCES tenants(id),
    extension  TEXT NOT NULL,
    paused     BOOLEAN NOT NULL DEFAULT FALSE,
    added_at   TIMESTAMPTZ NOT NULL DEFAULT NOW(),
    PRIMARY KEY (queue_id, extension)
);

CREATE TABLE IF NOT EXISTS call_logs (
    id             TEXT PRIMARY KEY,
    tenant_id      TEXT NOT NULL REFERENCES tenants(id),
    linked_id      TEXT NOT NULL UNIQUE,
    direction      TEXT NOT NULL DEFAULT 'internal',
    caller         TEXT NOT NULL,
    callee         TEXT NOT NULL,
    agent_id       TEXT,
    queue_id       TEXT,
    disposition    TEXT NOT NULL,
    duration       INT NOT NULL DEFAULT 0,
    billsec        INT NOT NULL DEFAULT 0,
    recording_path TEXT,
    started_at     TIMESTAMPTZ NOT NULL DEFAULT NOW(),
    ended_at       TIMESTAMPTZ NOT NULL DEFAULT NOW()
);

CREATE TABLE IF NOT EXISTS call_ai_insights (
    id              TEXT PRIMARY KEY,
    tenant_id       TEXT NOT NULL REFERENCES tenants(id),
    call_id         TEXT NOT NULL UNIQUE REFERENCES call_logs(id) ON DELETE CASCADE,
    status          TEXT NOT NULL DEFAULT 'pending',
    transcript      TEXT,
    summary         TEXT,
    sentiment       TEXT,
    agent_score     DOUBLE PRECISION,
    updated_at      TIMESTAMPTZ NOT NULL DEFAULT NOW()
);

INSERT INTO tenants (id, name) VALUES ('default', 'Default Tenant') ON CONFLICT (id) DO NOTHING;
