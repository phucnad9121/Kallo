-- Danh sách chặn số theo tenant (trước đây chỉ nằm trong bộ nhớ backend, mất khi khởi động lại).
CREATE TABLE IF NOT EXISTS blacklist (
    tenant_id  TEXT NOT NULL REFERENCES tenants(id),
    number     TEXT NOT NULL,
    reason     TEXT NOT NULL DEFAULT '',
    created_at TIMESTAMPTZ NOT NULL DEFAULT NOW(),
    PRIMARY KEY (tenant_id, number)
);
