// Package campaign chạy chiến dịch gọi ra theo kiểu "nhân viên trước, khách sau": chỉ quay số khách
// khi một nhân viên đã nhấc máy, nên không có cuộc nào khách nghe máy mà không có người trả lời.
package campaign

import (
	"crypto/rand"
	"encoding/hex"
	"errors"
	"regexp"
	"strings"
	"time"
)

// Trạng thái chiến dịch.
const (
	Paused    = "paused"
	Running   = "running"
	Completed = "completed"
)

// Trạng thái từng khách.
const (
	Pending     = "pending"     // chờ gọi (hoặc chờ gọi thử lại tại NextAt)
	Ringing     = "ringing"     // đang đổ chuông nhân viên, chưa quay số khách
	Dialing     = "dialing"     // nhân viên đã nhấc máy, đang gọi hoặc đang nói chuyện với khách
	Answered    = "answered"    // khách đã nghe máy
	Callback    = "callback"    // đã hẹn gọi lại tại NextAt
	Unreachable = "unreachable" // hết số lần thử
	Blocked     = "blocked"     // khách yêu cầu không gọi hoặc nằm trong danh sách chặn
)

var (
	ErrNotFound = errors.New("not found")
	ErrBusy     = errors.New("contact is being called")
)

// VN là múi giờ áp dụng cho khung giờ gọi (cố định để không phụ thuộc tzdata của container).
var VN = time.FixedZone("ICT", 7*3600)

type Campaign struct {
	ID           string    `json:"id"`
	TenantID     string    `json:"tenant_id"`
	Name         string    `json:"name"`
	Status       string    `json:"status"`
	Agents       []string  `json:"agents"`
	Weekdays     []int     `json:"weekdays"`
	StartTime    string    `json:"start_time"`
	EndTime      string    `json:"end_time"`
	MaxAttempts  int       `json:"max_attempts"`
	RetryMinutes int       `json:"retry_minutes"`
	WrapUp       int       `json:"wrap_up_seconds"`
	CreatedAt    time.Time `json:"created_at"`
}

type Contact struct {
	ID          string     `json:"id"`
	TenantID    string     `json:"-"`
	CampaignID  string     `json:"campaign_id"`
	Phone       string     `json:"phone"`
	Name        string     `json:"name"`
	Note        string     `json:"note"`
	Status      string     `json:"status"`
	Attempts    int        `json:"attempts"`
	Dials       int        `json:"dials"`
	NextAt      time.Time  `json:"next_at"`
	PreferAgent string     `json:"prefer_agent,omitempty"`
	Agent       string     `json:"agent,omitempty"`
	LinkedID    string     `json:"linked_id,omitempty"`
	LastResult  string     `json:"last_result,omitempty"`
	LastDialAt  *time.Time `json:"last_dial_at,omitempty"`
	ConnectedAt *time.Time `json:"connected_at,omitempty"`
	Billsec     int        `json:"billsec"`
	Outcome     string     `json:"outcome,omitempty"`
	OutcomeNote string     `json:"outcome_note,omitempty"`
}

// Stats là tiến độ của một chiến dịch.
type Stats struct {
	Total       int `json:"total"`
	Pending     int `json:"pending"`
	InProgress  int `json:"in_progress"`
	Answered    int `json:"answered"`
	Callback    int `json:"callback"`
	Unreachable int `json:"unreachable"`
	Blocked     int `json:"blocked"`
	Dialed      int `json:"dialed"`    // số khách đã được quay ít nhất một lần
	Connected   int `json:"connected"` // số khách từng nghe máy
	Dials       int `json:"dials"`     // tổng lượt quay
}

// Open là số khách còn phải gọi.
func (s Stats) Open() int { return s.Pending + s.InProgress + s.Callback }

// InHours cho biết thời điểm now có nằm trong ngày và khung giờ được phép gọi không.
func (c Campaign) InHours(now time.Time) bool {
	t := now.In(VN)
	hm := t.Format("15:04")
	if hm < c.StartTime || hm >= c.EndTime {
		return false
	}
	for _, d := range c.Weekdays {
		if d == int(t.Weekday()) {
			return true
		}
	}
	return false
}

var (
	rePhone  = regexp.MustCompile(`^(0\d{8,10}|1\d{2})$`)
	reStrip  = strings.NewReplacer(" ", "", ".", "", "-", "", "(", "", ")", "", "\t", "", "\u00a0", "")
	reDigits = regexp.MustCompile(`^84\d{8,10}$`)
	reNoZero = regexp.MustCompile(`^[35789]\d{8}$`) // di động bị Excel bỏ mất số 0 đầu
)

// NormalizePhone đưa số về dạng dialplan nhận (0xxxxxxxxx, hoặc máy nhánh 1XX để gọi thử nội bộ).
func NormalizePhone(raw string) (string, bool) {
	p := strings.TrimPrefix(reStrip.Replace(strings.TrimSpace(raw)), "+")
	if reDigits.MatchString(p) {
		p = "0" + p[2:]
	} else if reNoZero.MatchString(p) {
		p = "0" + p
	}
	return p, rePhone.MatchString(p)
}

// NewID sinh ID ngẫu nhiên có tiền tố.
func NewID(prefix string) string {
	b := make([]byte, 12)
	_, _ = rand.Read(b)
	return prefix + hex.EncodeToString(b)
}
