package jobs

import (
	"context"
	"errors"
	"io"
	"log/slog"
	"math"
	"os"
	"path/filepath"
	"strings"
	"testing"
	"time"

	"github.com/phucnad9121/kallo/backend/internal/ai/analyze"
	"github.com/phucnad9121/kallo/backend/internal/ai/model"
	"github.com/phucnad9121/kallo/backend/internal/ai/pipeline"
	"github.com/phucnad9121/kallo/backend/internal/ai/provider"
	"github.com/phucnad9121/kallo/backend/internal/ai/store"
	"github.com/phucnad9121/kallo/backend/internal/ai/transcribe"
	"github.com/phucnad9121/kallo/backend/internal/ai/usage"
	"github.com/phucnad9121/kallo/backend/internal/domain"
	"github.com/phucnad9121/kallo/backend/internal/repository"
)

type fakeSTT struct {
	calls int
	err   error
	texts []string
}

func (f *fakeSTT) Model() string { return transcribe.DefaultModel }
func (f *fakeSTT) Transcribe(context.Context, transcribe.Request) (transcribe.Response, error) {
	f.calls++
	if f.err != nil {
		return transcribe.Response{}, f.err
	}
	return transcribe.Response{Segments: []transcribe.RawSegment{{Start: 0.3, End: 1, Text: f.texts[(f.calls-1)%len(f.texts)]}}}, nil
}

type fakeLLM struct {
	calls  int
	err    error
	reply  string
	prompt string
}

func (f *fakeLLM) Model() string { return analyze.DefaultModel }
func (f *fakeLLM) Complete(_ context.Context, p analyze.Prompt) (analyze.Completion, error) {
	f.calls++
	f.prompt = p.User
	if f.err != nil {
		return analyze.Completion{}, f.err
	}
	return analyze.Completion{Content: f.reply, TokensIn: 1000, TokensOut: 100}, nil
}

type rig struct {
	st      *store.Memory
	privacy *repository.MemoryPrivacyStore
	stt     *fakeSTT
	llm     *fakeLLM
	run     *Runner
	now     time.Time
}

func newRig(t *testing.T) *rig {
	r := &rig{
		st: store.NewMemory(), privacy: repository.NewMemoryPrivacyStore(), now: time.Now().UTC(),
		stt: &fakeSTT{texts: []string{"số chị là 0903456281", "dạ giá 6.500.000 đồng ạ"}},
		llm: &fakeLLM{reply: `{"summary":[{"text":"Khách để lại số","evidence":[{"id":"s1","quote":"số chị là [PHONE_1]"}]}],"sentiment":"neutral"}`},
	}
	r.st.Now = func() time.Time { return r.now }
	p := pipeline.Pipeline{Store: r.st, Privacy: r.privacy, STT: r.stt, Prices: usage.DefaultPrices(), Now: r.st.Now,
		Analyzer: analyze.Analyzer{LLM: r.llm, Prices: usage.DefaultPrices()}}
	r.run = &Runner{Store: r.st, Run: p.Run, Name: "w", Lease: time.Minute, Timeout: time.Minute, Poll: time.Millisecond, Logger: slog.New(slog.NewTextHandler(io.Discard, nil)), Now: r.st.Now}
	return r
}

func recording(t *testing.T) model.Audio {
	dir := t.TempDir()
	s := make([]int16, 3*8000)
	for i := 4000; i < 16000; i++ {
		s[i] = int16(6000 * math.Sin(float64(i)*0.3))
	}
	a := model.Audio{Mixed: filepath.Join(dir, "a.wav"), Caller: filepath.Join(dir, "a-in.wav"), Callee: filepath.Join(dir, "a-out.wav"), Managed: true}
	for _, f := range a.Files() {
		if err := os.WriteFile(f, transcribe.EncodeWAV(s, 8000), 0o600); err != nil {
			t.Fatal(err)
		}
	}
	return a
}

func (r *rig) add(t *testing.T, direction string) string {
	a := model.Analysis{ID: store.NewID(), TenantID: "t1", Source: model.SourceUpload, Audio: recording(t), Meta: model.Meta{Direction: direction}, OccurredAt: r.now}
	if err := r.st.Create(a, nil); err != nil {
		t.Fatal(err)
	}
	return a.ID
}

func (r *rig) get(t *testing.T, id string) model.Analysis {
	a, err := r.st.Get("t1", id)
	if err != nil {
		t.Fatal(err)
	}
	return a
}

func TestSpeakersFollowDirection(t *testing.T) {
	for dir, want := range map[string][2]string{
		"inbound": {"customer", "agent"}, "outbound": {"agent", "customer"}, "internal": {"agent", "agent"}, "": {"unknown", "unknown"},
	} {
		r := newRig(t)
		id := r.add(t, dir)
		r.run.Next(context.Background())
		a := r.get(t, id)
		if a.Status != model.StatusDone {
			t.Fatalf("%s: %s %s", dir, a.Status, a.Error)
		}
		for _, s := range a.Segments {
			if s.Channel == "caller" && s.Speaker != want[0] || s.Channel == "callee" && s.Speaker != want[1] {
				t.Errorf("%q: kênh %s ghi là %s", dir, s.Channel, s.Speaker)
			}
		}
	}
}

func TestPersonalNumbersNeverReachLLM(t *testing.T) {
	r := newRig(t)
	id := r.add(t, "inbound")
	r.run.Next(context.Background())
	if strings.Contains(r.llm.prompt, "0903456281") || !strings.Contains(r.llm.prompt, "[PHONE_1]") || !strings.Contains(r.llm.prompt, "6.500.000 đồng") {
		t.Fatalf("lời nhắc sai: %s", r.llm.prompt)
	}
	a := r.get(t, id)
	if len(a.Findings.Summary) != 1 || a.Findings.Entities[0].Value != "[PHONE_1]" || a.Findings.Entities[0].Status != model.NeedsReview {
		t.Fatalf("got %+v", a.Findings)
	}
	if vs, _ := r.st.PersonalValues("t1", id); len(vs) != 1 || vs[0].Value != "0903456281" {
		t.Fatalf("got %+v", vs)
	}
}

func TestLLMFailureDoesNotTranscribeAgain(t *testing.T) {
	r := newRig(t)
	id := r.add(t, "inbound")
	r.llm.err = &provider.APIError{Status: 429, RetryAfter: 100 * time.Second}
	r.run.Next(context.Background())
	if a := r.get(t, id); a.Status != model.StatusPending {
		t.Fatalf("got %s", a.Status)
	}
	if r.now = r.now.Add(70 * time.Second); r.run.Next(context.Background()) {
		t.Fatal("phải chờ đủ Retry-After của nhà cung cấp")
	}
	r.llm.err, r.now = nil, r.now.Add(31*time.Second)
	r.run.Next(context.Background())
	if a := r.get(t, id); a.Status != model.StatusDone || r.stt.calls != 2 {
		t.Fatalf("status=%s, chép lời %d lần (muốn 2: mỗi kênh một lần)", a.Status, r.stt.calls)
	}
}

func TestRetriesBackOffThenFail(t *testing.T) {
	r := newRig(t)
	id := r.add(t, "inbound")
	r.stt.err = &provider.APIError{Provider: "speech-to-text", Status: 503, Message: "tài khoản org_123"}
	for _, d := range Delays {
		if !r.run.Next(context.Background()) || r.run.Next(context.Background()) {
			t.Fatal("mỗi lần thử phải cách nhau một khoảng chờ")
		}
		r.now = r.now.Add(d)
	}
	r.run.Next(context.Background())
	a := r.get(t, id)
	if a.Status != model.StatusFailed || !strings.Contains(a.Error, "status 503") || strings.Contains(a.Error, "org_123") || r.stt.calls != len(Delays)+1 {
		t.Fatalf("%s %q sau %d lần", a.Status, a.Error, r.stt.calls)
	}
}

func TestPrivacyAndBudgetStopBeforeSending(t *testing.T) {
	r := newRig(t)
	id := r.add(t, "inbound")
	_ = r.privacy.SavePrivacy("t1", domain.PrivacySettings{AIEnabled: false})
	r.run.Next(context.Background())
	if a := r.get(t, id); a.ErrorCode != "ai_disabled" || r.stt.calls != 0 {
		t.Fatalf("%s, đã gửi %d lần", a.ErrorCode, r.stt.calls)
	}

	r = newRig(t)
	id = r.add(t, "inbound")
	_ = r.st.SaveSettings("t1", store.Settings{MonthlyBudgetUSD: 1})
	_ = r.st.AddUsage("t1", "x", []usage.Record{{CostUSD: 1}})
	r.run.Next(context.Background())
	if a := r.get(t, id); a.Status != model.StatusFailed || a.ErrorCode != "budget_exceeded" || r.stt.calls != 0 {
		t.Fatalf("%s, đã gửi %d lần", a.ErrorCode, r.stt.calls)
	}
}

func TestShutdownReturnsJob(t *testing.T) {
	r := newRig(t)
	id := r.add(t, "inbound")
	ctx, cancel := context.WithCancel(context.Background())
	run := r.run.Run
	r.run.Run = func(c context.Context, j store.Job) error { cancel(); <-c.Done(); return c.Err() }
	r.run.Next(ctx)
	r.run.Run = run
	if !r.run.Next(context.Background()) || r.get(t, id).Status != model.StatusDone {
		t.Fatal("việc phải chạy tiếp ngay sau khi khởi động lại")
	}
}

func TestSilentCallFinishesWithoutCost(t *testing.T) {
	r := newRig(t)
	id := r.add(t, "inbound")
	for _, f := range r.get(t, id).Audio.Files() {
		_ = os.WriteFile(f, transcribe.EncodeWAV(make([]int16, 40000), 8000), 0o600)
	}
	r.run.Next(context.Background())
	if a := r.get(t, id); a.Status != model.StatusDone || r.stt.calls+r.llm.calls != 0 {
		t.Fatalf("%s, gọi dịch vụ %d lần", a.Status, r.stt.calls+r.llm.calls)
	}
}

func TestPurgeRemovesAudio(t *testing.T) {
	r := newRig(t)
	id := r.add(t, "inbound")
	files := r.get(t, id).Audio.Files()
	_ = r.st.SaveSettings("t1", store.Settings{RetentionDays: 30})
	r.now = r.now.AddDate(0, 0, 31)
	r.run.Purge()
	if _, err := r.st.Get("t1", id); !errors.Is(err, store.ErrNotFound) {
		t.Fatal("phân tích quá hạn phải bị xóa")
	}
	if _, err := os.Stat(files[0]); !errors.Is(err, os.ErrNotExist) {
		t.Fatal("file ghi âm quá hạn phải bị xóa")
	}
}
