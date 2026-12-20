-- Hàng đợi gửi webhook bền vững: lần gửi đang chờ thử lại không mất khi khởi động lại backend.
CREATE TABLE IF NOT EXISTS webhook_deliveries (
    id          TEXT PRIMARY KEY,
    tenant_id   TEXT NOT NULL REFERENCES tenants(id),
    endpoint_id TEXT NOT NULL,
    event       TEXT NOT NULL,
    attempts    INT NOT NULL DEFAULT 0,
    status      TEXT NOT NULL,          -- pending | delivered | failed
    last_code   INT NOT NULL DEFAULT 0,
    last_error  TEXT NOT NULL DEFAULT '',
    next_at     TIMESTAMPTZ,
    updated_at  TIMESTAMPTZ NOT NULL DEFAULT NOW(),
    body        TEXT NOT NULL           -- JSON đã ký lúc gửi (giữ nguyên id sự kiện khi thử lại)
);
CREATE INDEX IF NOT EXISTS idx_webhook_deliveries_pending ON webhook_deliveries (status) WHERE status = 'pending';
CREATE INDEX IF NOT EXISTS idx_webhook_deliveries_endpoint ON webhook_deliveries (tenant_id, endpoint_id, updated_at DESC);
