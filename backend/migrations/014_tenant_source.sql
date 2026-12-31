-- Nguồn tạo tenant: 'crm' khi CRM tự đăng ký workspace (mã lấy từ ID workspace, không đổi),
-- 'manual' khi nhà vận hành gõ mã tay. Dashboard chỉ cho nạp số vào tenant 'crm' để CRM thấy được.
-- Tenant cũ để 'manual'; tenant nào CRM gọi tới bằng X-Kallo-Tenant sẽ được tự chuyển sang 'crm'.
ALTER TABLE tenants ADD COLUMN IF NOT EXISTS source TEXT NOT NULL DEFAULT 'manual';
