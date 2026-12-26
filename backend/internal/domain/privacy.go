package domain

// PrivacySettings: quyền riêng tư dữ liệu cuộc gọi theo tenant.
type PrivacySettings struct {
	RecordingNotice bool `json:"recording_notice"` // phát thông báo ghi âm đầu cuộc gọi
	AIEnabled       bool `json:"ai_enabled"`       // cho phép gửi audio sang STT/LLM bên ngoài
	RedactPII       bool `json:"redact_pii"`       // che SĐT, CCCD, số thẻ, email trong transcript
}

// DefaultPrivacy áp dụng cho tenant chưa từng lưu cài đặt.
func DefaultPrivacy() PrivacySettings {
	return PrivacySettings{RecordingNotice: true, AIEnabled: true, RedactPII: true}
}
