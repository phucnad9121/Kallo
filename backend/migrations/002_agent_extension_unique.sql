-- Mỗi máy nhánh chỉ gán cho một nhân viên trong cùng tenant (voice-token cấp theo máy nhánh).
CREATE UNIQUE INDEX IF NOT EXISTS agents_tenant_extension_uniq ON agents (tenant_id, extension);
-- Mỗi tài khoản đăng nhập có tối đa một hồ sơ nhân viên.
CREATE UNIQUE INDEX IF NOT EXISTS agents_user_uniq ON agents (user_id);
