package model

import "time"

const (
	SourceCall       = "call"       // cuộc gọi trong Kallo
	SourceUpload     = "upload"     // file ghi âm gửi qua API
	SourceTranscript = "transcript" // bản chữ có sẵn gửi qua API

	StepTranscribe = "transcribe"
	StepAnalyze    = "analyze"
)

// Meta là thông tin cuộc gọi đã biết chắc trước khi phân tích.
type Meta struct {
	Direction   string   `json:"direction,omitempty"`
	Language    string   `json:"language,omitempty"`
	KnownPhones []string `json:"known_phones,omitempty"`
	KnownNames  []string `json:"known_names,omitempty"`
}

// Audio là vị trí file trên máy chủ, không bao giờ trả ra ngoài. Managed: file do API nhận, thuộc về
// phân tích này và được xóa cùng nó.
type Audio struct {
	Mixed   string `json:"mixed,omitempty"`
	Caller  string `json:"caller,omitempty"`
	Callee  string `json:"callee,omitempty"`
	Managed bool   `json:"managed,omitempty"`
}

// Files trả các đường dẫn đang có.
func (a Audio) Files() []string {
	var out []string
	for _, p := range []string{a.Mixed, a.Caller, a.Callee} {
		if p != "" {
			out = append(out, p)
		}
	}
	return out
}

// Analysis là bản ghi đầy đủ ở máy chủ.
type Analysis struct {
	ID, TenantID   string
	Source         string
	CallID         string
	ExternalRef    string
	AgentID        string
	ProfileID      string // rỗng = hồ sơ mặc định lúc chạy
	ProfileVersion int
	Status, Step   string
	ErrorCode      string
	Error          string
	Meta           Meta
	Audio          Audio
	DurationSec    float64
	Redacted       bool
	Segments       []Segment
	Findings       *Findings
	Review         *Review
	OccurredAt     time.Time
	CreatedAt      time.Time
	CompletedAt    *time.Time
}

// Review là phần người dùng sửa, lưu cạnh bản gốc. Khóa dựa trên nội dung chứ không dựa trên mã e1, s1, vì
// chạy phân tích lại có thể đánh số khác.
type Review struct {
	UpdatedAt   time.Time                `json:"updated_at"`
	UpdatedBy   string                   `json:"updated_by"`
	Summary     []string                 `json:"summary,omitempty"`
	ActionItems *[]ActionItem            `json:"action_items,omitempty"`
	Entities    map[string]EntityReview  `json:"entities,omitempty"` // khóa: loại|giá trị gốc
	Fields      map[string]string        `json:"fields,omitempty"`
	Segments    map[string]SegmentReview `json:"segments,omitempty"` // khóa: kênh|mốc giây|mã câu
}

type EntityReview struct {
	Type      string `json:"type"`
	Original  string `json:"original"`
	Value     string `json:"value"`
	Unit      string `json:"unit,omitempty"`
	Sensitive bool   `json:"sensitive,omitempty"`
}

type SegmentReview struct {
	Original string `json:"original"`
	Text     string `json:"text"`
}
