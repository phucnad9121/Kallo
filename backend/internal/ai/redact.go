package ai

import "github.com/phucnad9121/kallo/backend/internal/ai/sensitive"

// Policy là chính sách quyền riêng tư AI của một tenant.
type Policy struct {
	AIEnabled bool // false: không gửi audio/transcript ra dịch vụ AI bên ngoài
	RedactPII bool // true: che thông tin nhạy cảm trước khi gửi LLM và lưu transcript
}

// PolicySource trả chính sách theo tenant (httpapi cung cấp từ cấu hình Dashboard).
type PolicySource interface {
	AIPolicy(tenantID string) Policy
}

// DefaultPolicy: bật AI và luôn che PII.
func DefaultPolicy() Policy { return Policy{AIEnabled: true, RedactPII: true} }

// RedactPII che email, số điện thoại, CCCD, số thẻ; giá tiền và ngày tháng được giữ nguyên.
func RedactPII(s string) string { return sensitive.NewVault().Mask(s) }

func redactSegments(segs []Segment) []Segment {
	vault := sensitive.NewVault() // một kho chung để cùng một số luôn có cùng nhãn trong cuộc gọi
	out := make([]Segment, len(segs))
	for i, sg := range segs {
		sg.Text = vault.Mask(sg.Text)
		out[i] = sg
	}
	return out
}
