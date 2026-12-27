// Package store lưu phân tích, hàng đợi việc, hồ sơ, hạn mức và chi phí AI. Postgres dùng khi chạy thật;
// bản trong bộ nhớ dùng cho test và khi dev không có Postgres.
package store

import (
	"crypto/rand"
	"encoding/hex"
	"errors"
	"time"

	"github.com/phucnad9121/kallo/backend/internal/ai/model"
	"github.com/phucnad9121/kallo/backend/internal/ai/profile"
	"github.com/phucnad9121/kallo/backend/internal/ai/sensitive"
	"github.com/phucnad9121/kallo/backend/internal/ai/transcribe"
	"github.com/phucnad9121/kallo/backend/internal/ai/usage"
)

var (
	ErrNotFound = errors.New("analysis not found")
	ErrBusy     = errors.New("analysis is running")
	// ErrLostLease: việc đã được giao cho worker khác hoặc phân tích đã bị xóa; bỏ kết quả đang làm.
	ErrLostLease = errors.New("job lease lost")
)

// Job là một việc đang được worker này giữ.
type Job struct {
	ID         int64
	TenantID   string
	AnalysisID string
	FromStep   string
	Attempts   int
	Worker     string
}

// Finished là việc vừa xong mà backend chưa phát thông báo.
type Finished struct {
	JobID      int64
	TenantID   string
	AnalysisID string
}

// Settings là cấu hình AI theo doanh nghiệp.
type Settings struct {
	MonthlyBudgetUSD float64 `json:"monthly_budget_usd"` // 0 = không giới hạn
	RetentionDays    int     `json:"retention_days"`     // 0 = giữ mãi
	MinDurationSec   int     `json:"min_duration_sec"`
}

func DefaultSettings() Settings { return Settings{MinDurationSec: 5} }

// UsageTotal là tổng lượng dùng trong một khoảng thời gian.
type UsageTotal struct {
	AudioSeconds float64 `json:"audio_seconds"`
	TokensIn     int64   `json:"tokens_in"`
	TokensOut    int64   `json:"tokens_out"`
	CostUSD      float64 `json:"cost_usd"`
}

// Filter lọc danh sách; báo cáo và danh sách dùng chung bộ lọc này nên con số luôn khớp khi bấm vào.
type Filter struct {
	TenantID     string
	Since, Until time.Time // theo thời điểm cuộc gọi
	AgentID      string
	Source       string
	Status       string
	Topic        string
	Sentiment    string
	Alert        string // AnyAlert = có ít nhất một cảnh báo
	Criterion    string // kèm CriterionResult
	Result       string
	NeedsReview  bool
	ExternalRef  string
}

// AnyAlert không thể trùng khóa cảnh báo vì khóa chỉ gồm chữ, số, _ và -.
const AnyAlert = "*"

// Match áp các điều kiện nằm trong kết quả AI.
func (f Filter) Match(a model.Analysis) bool {
	if f.Topic == "" && f.Sentiment == "" && f.Alert == "" && f.Criterion == "" && !f.NeedsReview {
		return true
	}
	if a.Findings == nil || a.Status != model.StatusDone {
		return false
	}
	has := func(n int, ok func(i int) bool) bool {
		for i := 0; i < n; i++ {
			if ok(i) {
				return true
			}
		}
		return false
	}
	x := a.Findings
	return (f.Topic == "" || has(len(x.Topics), func(i int) bool { return x.Topics[i] == f.Topic })) &&
		(f.Sentiment == "" || x.Sentiment == f.Sentiment) &&
		(f.Alert == "" || has(len(x.Alerts), func(i int) bool { return f.Alert == AnyAlert || x.Alerts[i].Type == f.Alert })) &&
		(f.Criterion == "" || has(len(x.Scorecard), func(i int) bool {
			return x.Scorecard[i].Key == f.Criterion && (f.Result == "" || x.Scorecard[i].Result == f.Result)
		})) &&
		(!f.NeedsReview || PendingReview(a) > 0)
}

// PendingReview đếm số giá trị còn chờ người xác nhận.
func PendingReview(a model.Analysis) int {
	if a.Findings == nil {
		return 0
	}
	n := 0
	for _, e := range a.Findings.Entities {
		if e.Status != model.NeedsReview {
			continue
		}
		if a.Review != nil {
			if _, done := a.Review.Entities[e.Type+"|"+e.Value]; done {
				continue
			}
		}
		n++
	}
	return n
}

// MaxListed giới hạn số phân tích đọc cho một danh sách hoặc báo cáo.
const MaxListed = 5000

// Store là toàn bộ thao tác dữ liệu của Kallo AI. Mọi hàm đọc/ghi theo người dùng đều nhận tenantID.
type Store interface {
	// Phân tích
	Create(a model.Analysis, given []transcribe.Utterance) error // given: bản chữ có sẵn, nil nếu cần chép lời
	Get(tenantID, id string) (model.Analysis, error)
	GetByCall(tenantID, callID string) (model.Analysis, error)
	List(f Filter) ([]model.Analysis, error) // mới nhất trước, không kèm Segments
	Requeue(tenantID, id, fromStep, profileID string) error
	SaveReview(tenantID, id string, r *model.Review) error
	PersonalValues(tenantID, id string) ([]sensitive.Value, error)
	Delete(tenantID, id string) (model.Analysis, error)
	Expired(now time.Time) ([]model.Analysis, error) // quá thời hạn lưu của doanh nghiệp

	// Hàng đợi (worker)
	Claim(worker string, lease time.Duration) (*Job, error) // nil khi không có việc
	Extend(j Job, lease time.Duration) error
	Parts(j Job) (map[string][]transcribe.Utterance, error)
	SavePart(j Job, key string, us []transcribe.Utterance) error
	SaveTranscript(j Job, segs []model.Segment, values []sensitive.Value, duration float64, redacted bool) error
	Complete(j Job, f model.Findings, p model.ProfileRef) error
	Retry(j Job, at time.Time, reason string) error
	Fail(j Job, code, reason string) error
	Release(j Job) error // trả việc khi worker tắt chủ động, không tính là một lần thử

	// Thông báo (backend)
	Unnotified(limit int) ([]Finished, error)
	MarkNotified(jobID int64) error

	// Chi phí
	AddUsage(tenantID, analysisID string, rs []usage.Record) error
	Usage(tenantID string, since time.Time) (UsageTotal, error)

	// Cấu hình
	GetSettings(tenantID string) (Settings, error)
	SaveSettings(tenantID string, s Settings) error
	Profiles(tenantID string) ([]profile.Profile, error)  // phiên bản mới nhất của từng hồ sơ
	Profile(tenantID, id string) (profile.Profile, error) // id rỗng = hồ sơ mặc định
	SaveProfile(tenantID string, p profile.Profile) (profile.Profile, error)
	DeleteProfile(tenantID, id string) error
}

// NewID sinh mã phân tích.
func NewID() string {
	b := make([]byte, 10)
	_, _ = rand.Read(b)
	return "ana_" + hex.EncodeToString(b)
}

// MonthStart là mốc tính hạn mức tháng.
func MonthStart(t time.Time) time.Time {
	return time.Date(t.Year(), t.Month(), 1, 0, 0, 0, 0, t.Location())
}

// withBuiltin thêm hồ sơ chung khi doanh nghiệp chưa tự sửa, và bảo đảm luôn có đúng một hồ sơ mặc định.
func withBuiltin(ps []profile.Profile) []profile.Profile {
	builtin, hasDefault := true, false
	for _, p := range ps {
		builtin = builtin && p.ID != profile.DefaultID
		hasDefault = hasDefault || p.IsDefault
	}
	if builtin {
		d := profile.Default()
		d.IsDefault = !hasDefault
		ps = append([]profile.Profile{d}, ps...)
	} else if !hasDefault {
		for i := range ps {
			ps[i].IsDefault = ps[i].ID == profile.DefaultID
		}
	}
	return ps
}

func pick(ps []profile.Profile, id string) (profile.Profile, error) {
	for _, p := range ps {
		if p.ID == id || id == "" && p.IsDefault {
			return p, nil
		}
	}
	return profile.Profile{}, ErrProfileNotFound
}

var (
	ErrProfileNotFound = errors.New("profile not found")
	ErrProfileDefault  = errors.New("the default profile cannot be deleted")
)

const givenPart = "given:0" // bản chữ có sẵn, xử lý như một phần đã chép lời
