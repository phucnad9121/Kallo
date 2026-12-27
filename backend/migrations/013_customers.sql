-- Danh bạ khách hàng dùng chung của tenant (trước đây chỉ nằm trong trình duyệt của từng nhân viên).
CREATE TABLE IF NOT EXISTS customers (
    id         TEXT PRIMARY KEY,
    tenant_id  TEXT NOT NULL REFERENCES tenants(id),
    phone      TEXT NOT NULL,
    name       TEXT NOT NULL,
    company    TEXT NOT NULL DEFAULT '',
    email      TEXT NOT NULL DEFAULT '',
    tier       TEXT NOT NULL DEFAULT 'Mới',
    created_at TIMESTAMPTZ NOT NULL DEFAULT NOW(),
    UNIQUE (tenant_id, phone)
);

CREATE TABLE IF NOT EXISTS customer_notes (
    id          TEXT PRIMARY KEY,
    tenant_id   TEXT NOT NULL REFERENCES tenants(id),
    customer_id TEXT NOT NULL REFERENCES customers(id) ON DELETE CASCADE,
    body        TEXT NOT NULL,
    created_by  TEXT NOT NULL DEFAULT '',
    created_at  TIMESTAMPTZ NOT NULL DEFAULT NOW()
);
CREATE INDEX IF NOT EXISTS idx_customer_notes ON customer_notes (tenant_id, customer_id, created_at DESC);

-- Cuộc gọi nhỡ đã gọi lại (trước đây chỉ nằm trong bộ nhớ backend, mất khi khởi động lại).
CREATE TABLE IF NOT EXISTS callback_done (
    tenant_id TEXT NOT NULL REFERENCES tenants(id),
    call_id   TEXT NOT NULL,
    done_by   TEXT NOT NULL DEFAULT '',
    done_at   TIMESTAMPTZ NOT NULL DEFAULT NOW(),
    PRIMARY KEY (tenant_id, call_id)
);
