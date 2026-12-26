// Package model định nghĩa hợp đồng dữ liệu của kết quả phân tích cuộc gọi. Thêm trường mới thì giữ nguyên
// SchemaVersion; đổi nghĩa hoặc bỏ trường thì tăng.
package model

import "time"

// SchemaVersion là phiên bản hợp đồng trả cho mọi web tích hợp.
const SchemaVersion = 1

const (
	SpeakerAgent    = "agent"
	SpeakerCustomer = "customer"
	SpeakerUnknown  = "unknown"

	ChannelCaller = "caller" // người gọi
	ChannelCallee = "callee" // người nghe
	ChannelMixed  = "mixed"  // một kênh chung, chưa tách được người nói

	DirectionInbound  = "inbound"
	DirectionOutbound = "outbound"
	DirectionInternal = "internal"

	StatusPending    = "pending"
	StatusProcessing = "processing"
	StatusDone       = "done"
	StatusFailed     = "failed"

	Verified        = "verified"
	NeedsReview     = "needs_review"
	ConfirmedByUser = "confirmed_by_user"

	Pass             = "pass"
	Fail             = "fail"
	InsufficientData = "insufficient_data"

	EntityPhone    = "phone"
	EntityMoney    = "money"
	EntityDatetime = "datetime"
	EntityName     = "name"
	EntityEmail    = "email"
	EntityIDNumber = "id_number"
	EntityCard     = "card"
	EntityNumber   = "number"
)

// Segment là một câu nói có người nói và mốc giây.
type Segment struct {
	ID            string  `json:"id"`
	Start         float64 `json:"start"`
	End           float64 `json:"end"`
	Speaker       string  `json:"speaker"`
	Channel       string  `json:"channel"`
	Text          string  `json:"text"`
	LowConfidence bool    `json:"low_confidence"`
	OriginalText  string  `json:"original_text,omitempty"` // có khi người dùng đã sửa câu
}

// Statement là một ý có bằng chứng.
type Statement struct {
	Text        string   `json:"text"`
	Evidence    []string `json:"evidence"`
	NeedsReview bool     `json:"needs_review,omitempty"` // có con số không khớp bản chữ
}

type ActionItem struct {
	Text     string   `json:"text"`
	Owner    string   `json:"owner,omitempty"` // agent | customer
	Due      string   `json:"due,omitempty"`   // YYYY-MM-DD
	Evidence []string `json:"evidence"`
}

// Entity là dữ liệu quan trọng. Sensitive: value đã che, muốn xem đầy đủ phải có quyền.
type Entity struct {
	ID            string   `json:"id"`
	Type          string   `json:"type"`
	Value         string   `json:"value"`
	Unit          string   `json:"unit,omitempty"` // VND với tiền
	Status        string   `json:"status"`
	ReasonCode    string   `json:"reason_code,omitempty"`
	Reason        string   `json:"reason,omitempty"`
	Evidence      []string `json:"evidence"`
	Sensitive     bool     `json:"sensitive,omitempty"`
	OriginalValue string   `json:"original_value,omitempty"` // giá trị AI đưa ra trước khi người dùng sửa
}

type Field struct {
	Label    string   `json:"label"`
	Value    string   `json:"value"`
	Evidence []string `json:"evidence"`
	Edited   bool     `json:"edited,omitempty"`
}

type Criterion struct {
	Key      string   `json:"key"`
	Label    string   `json:"label"`
	Result   string   `json:"result"`
	Reason   string   `json:"reason"`
	Evidence []string `json:"evidence"`
}

type Alert struct {
	Type     string   `json:"type"`
	Label    string   `json:"label"`
	Speaker  string   `json:"speaker"`
	At       float64  `json:"at"`
	Reason   string   `json:"reason"`
	Evidence []string `json:"evidence"`
}

// Findings là phần kết luận của AI sau khi đã kiểm chứng.
type Findings struct {
	Summary        []Statement      `json:"summary"`
	CustomerIntent string           `json:"customer_intent,omitempty"`
	Sentiment      string           `json:"sentiment,omitempty"` // positive | neutral | negative
	Topics         []string         `json:"topics"`
	ActionItems    []ActionItem     `json:"action_items"`
	Entities       []Entity         `json:"entities"`
	Fields         map[string]Field `json:"fields"`
	Scorecard      []Criterion      `json:"scorecard"`
	Score          *float64         `json:"score"` // 0-10 theo tỷ lệ tiêu chí đạt; null khi không đủ dữ liệu
	Alerts         []Alert          `json:"alerts"`
}

type ProfileRef struct {
	ID      string `json:"id"`
	Version int    `json:"version"`
}

// ReviewInfo cho biết phần nào đã được người dùng sửa và bản gốc của AI.
type ReviewInfo struct {
	UpdatedAt           time.Time    `json:"updated_at"`
	UpdatedBy           string       `json:"updated_by"`
	OriginalSummary     []Statement  `json:"original_summary,omitempty"`
	OriginalActionItems []ActionItem `json:"original_action_items,omitempty"`
}

// Result là kết quả trả cho Dashboard, widget, API và webhook.
type Result struct {
	SchemaVersion int        `json:"schema_version"`
	AnalysisID    string     `json:"analysis_id"`
	ExternalRef   string     `json:"external_ref,omitempty"`
	CallID        string     `json:"call_id,omitempty"`
	Source        string     `json:"source"`
	Direction     string     `json:"direction,omitempty"`
	AgentID       string     `json:"agent_id,omitempty"`
	Status        string     `json:"status"`
	Step          string     `json:"step,omitempty"`
	ErrorCode     string     `json:"error_code,omitempty"`
	Error         string     `json:"error,omitempty"`
	Profile       ProfileRef `json:"profile"`
	DurationSec   float64    `json:"duration_sec,omitempty"`
	HasAudio      bool       `json:"has_audio"`
	Segments      []Segment  `json:"segments"`
	Findings
	Review      *ReviewInfo `json:"review,omitempty"`
	OccurredAt  time.Time   `json:"occurred_at"`
	CreatedAt   time.Time   `json:"created_at"`
	CompletedAt *time.Time  `json:"completed_at,omitempty"`
}

// SpeakersFor cho biết ai ở kênh người gọi và kênh người nghe theo chiều gọi. Cuộc gọi nội bộ: cả hai là
// nhân viên, phân biệt nhau bằng channel.
func SpeakersFor(direction string) (caller, callee string) {
	switch direction {
	case DirectionInbound:
		return SpeakerCustomer, SpeakerAgent
	case DirectionOutbound:
		return SpeakerAgent, SpeakerCustomer
	case DirectionInternal:
		return SpeakerAgent, SpeakerAgent
	}
	return SpeakerUnknown, SpeakerUnknown
}

// Scorable: chỉ chấm điểm khi biết rõ ai là nhân viên, ai là khách.
func Scorable(segs []Segment) bool {
	var agent, customer bool
	for _, s := range segs {
		agent = agent || s.Speaker == SpeakerAgent
		customer = customer || s.Speaker == SpeakerCustomer
	}
	return agent && customer
}
