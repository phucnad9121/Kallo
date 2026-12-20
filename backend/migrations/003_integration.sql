-- Tích hợp hệ thống ngoài (CRM): API key máy-với-máy và webhook gửi đi, theo tenant.
CREATE TABLE IF NOT EXISTS api_keys (
    id           TEXT PRIMARY KEY,
    tenant_id    TEXT NOT NULL REFERENCES tenants(id),
    name         TEXT NOT NULL,
    prefix       TEXT NOT NULL,
    -- Chỉ lưu SHA-256 của khóa; khóa gốc không bao giờ nằm trong DB.
    key_hash     TEXT NOT NULL UNIQUE,
    created_at   TIMESTAMPTZ NOT NULL DEFAULT NOW(),
    last_used_at TIMESTAMPTZ
);
CREATE INDEX IF NOT EXISTS api_keys_tenant_idx ON api_keys (tenant_id);

CREATE TABLE IF NOT EXISTS webhook_endpoints (
    id              TEXT PRIMARY KEY,
    tenant_id       TEXT NOT NULL REFERENCES tenants(id),
    url             TEXT NOT NULL,
    events          TEXT NOT NULL, -- danh sách sự kiện, cách nhau dấu phẩy
    secret          TEXT NOT NULL,
    -- Bí mật cũ vẫn được ký kèm tới prev_expires_at sau khi xoay vòng.
    prev_secret     TEXT NOT NULL DEFAULT '',
    prev_expires_at TIMESTAMPTZ NOT NULL DEFAULT 'epoch',
    created_at      TIMESTAMPTZ NOT NULL DEFAULT NOW()
);
CREATE INDEX IF NOT EXISTS webhook_endpoints_tenant_idx ON webhook_endpoints (tenant_id);
