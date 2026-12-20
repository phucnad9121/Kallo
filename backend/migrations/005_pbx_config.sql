-- Cấu hình viễn thông theo tenant (trunk, DID, định tuyến vào/ra) lưu nguyên khối JSON:
-- backend giữ bản trong bộ nhớ và ghi lại cả khối sau mỗi lần sửa.
CREATE TABLE IF NOT EXISTS pbx_config (
    tenant_id  TEXT PRIMARY KEY REFERENCES tenants(id),
    data       JSONB NOT NULL,
    updated_at TIMESTAMPTZ NOT NULL DEFAULT NOW()
);
