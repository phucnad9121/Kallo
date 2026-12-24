-- SIP Call-ID chân trình duyệt của máy nhánh xử lý cuộc gọi: CRM ghép ghi chú cuối cuộc gọi
-- (lưu theo CallInfo.sipCallId của SDK) với CDR. Rỗng với cuộc gọi cũ hoặc không qua WebRTC.
ALTER TABLE call_logs ADD COLUMN IF NOT EXISTS sip_call_id TEXT;
CREATE INDEX IF NOT EXISTS idx_call_logs_sip_call_id ON call_logs (tenant_id, sip_call_id) WHERE sip_call_id IS NOT NULL;
