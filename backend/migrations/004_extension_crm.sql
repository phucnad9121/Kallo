-- Máy nhánh gắn với user của hệ thống ngoài (CRM) và thời gian đổ chuông riêng.
ALTER TABLE extensions ADD COLUMN IF NOT EXISTS external_user_id TEXT;
ALTER TABLE extensions ADD COLUMN IF NOT EXISTS ring_timeout INT NOT NULL DEFAULT 30;
-- Mỗi user CRM có tối đa một máy nhánh trong cùng tenant.
CREATE UNIQUE INDEX IF NOT EXISTS extensions_tenant_external_user_uniq
    ON extensions (tenant_id, external_user_id) WHERE external_user_id IS NOT NULL;
