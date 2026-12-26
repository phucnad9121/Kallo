-- Quyền riêng tư dữ liệu cuộc gọi theo tenant (trước đây chỉ nằm trong bộ nhớ backend: tenant đã tắt AI
-- bị bật lại sau mỗi lần khởi động). Không có dòng nào = dùng mặc định.
CREATE TABLE IF NOT EXISTS tenant_privacy (
    tenant_id        TEXT PRIMARY KEY REFERENCES tenants(id),
    recording_notice BOOLEAN NOT NULL,
    ai_enabled       BOOLEAN NOT NULL,
    redact_pii       BOOLEAN NOT NULL,
    updated_at       TIMESTAMPTZ NOT NULL DEFAULT NOW()
);
