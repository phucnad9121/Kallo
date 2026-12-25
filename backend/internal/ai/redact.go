package ai

import (
	"regexp"
	"strings"
)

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

var (
	reEmail = regexp.MustCompile(`(?i)[a-z0-9._%+-]+@[a-z0-9.-]+\.[a-z]{2,}`)
	// Chuỗi chữ số dài (có thể ngăn bởi khoảng trắng, chấm, gạch): số thẻ, CCCD, số điện thoại.
	reDigitRun = regexp.MustCompile(`\+?\d(?:[\s.\-]?\d){6,}`)
	// Chuỗi chữ số đọc bằng lời (Whisper hay chép "không chín một hai ..."), từ 7 từ trở lên.
	reSpokenDigits = regexp.MustCompile(`(?i)\b(?:(?:không|một|mốt|hai|ba|bốn|tư|năm|lăm|sáu|bảy|bẩy|tám|chín|linh|lẻ)[\s,.\-]+){6,}(?:không|một|mốt|hai|ba|bốn|tư|năm|lăm|sáu|bảy|bẩy|tám|chín)\b`)
)

// RedactPII che email, số điện thoại, CCCD, số thẻ (dạng chữ số hoặc đọc bằng lời).
// Chuỗi ngắn hơn 7 chữ số (giờ, số tiền nhỏ, máy nhánh) được giữ nguyên.
func RedactPII(s string) string {
	s = reEmail.ReplaceAllString(s, "[EMAIL]")
	s = reDigitRun.ReplaceAllStringFunc(s, func(m string) string {
		digits := 0
		for _, r := range m {
			if r >= '0' && r <= '9' {
				digits++
			}
		}
		switch {
		case digits >= 13:
			return "[SỐ THẺ]"
		case digits == 12:
			return "[CCCD]"
		case strings.HasPrefix(m, "0") || strings.HasPrefix(m, "+84") || strings.HasPrefix(m, "84"):
			return "[SĐT]"
		default:
			return "[SỐ]"
		}
	})
	return reSpokenDigits.ReplaceAllString(s, "[SỐ]")
}

func redactSegments(segs []Segment) []Segment {
	out := make([]Segment, len(segs))
	for i, sg := range segs {
		sg.Text = RedactPII(sg.Text)
		out[i] = sg
	}
	return out
}
