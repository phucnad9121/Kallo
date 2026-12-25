package campaign

import (
	"context"
	"errors"
	"testing"
	"time"

	"github.com/phucnad9121/kallo/backend/internal/contracts"
)

type fakeOrig struct {
	calls []string // agent>phone
	last  string   // linkedID gần nhất
	err   error
}

func (f *fakeOrig) CampaignOriginate(_ context.Context, _, agent, phone, linkedID, _ string) error {
	f.calls = append(f.calls, agent+">"+phone)
	f.last = linkedID
	return f.err
}

type rig struct {
	t     *testing.T
	d     *Dialer
	st    *MemoryStore
	orig  *fakeOrig
	now   time.Time
	state map[string]string
}

// newRig dựng chiến dịch chạy lúc 9h sáng thứ Hai giờ Việt Nam.
func newRig(t *testing.T, agents []string, phones ...string) *rig {
	r := &rig{t: t, st: NewMemoryStore(), orig: &fakeOrig{}, state: map[string]string{},
		now: time.Date(2026, 12, 21, 9, 0, 0, 0, VN)}
	_ = r.st.SaveCampaign(Campaign{ID: "c1", TenantID: "t1", Name: "CSKH", Status: Running, Agents: agents,
		Weekdays: []int{1, 2, 3, 4, 5}, StartTime: "08:00", EndTime: "17:00", MaxAttempts: 2, RetryMinutes: 30, WrapUp: 15})
	var list []Contact
	for _, p := range phones {
		list = append(list, Contact{ID: "k" + p, TenantID: "t1", CampaignID: "c1", Phone: p, Status: Pending, NextAt: r.now})
	}
	if _, err := r.st.AddContacts(list); err != nil {
		t.Fatal(err)
	}
	for _, a := range agents {
		r.state[a] = "available"
	}
	r.d = &Dialer{Store: r.st, Orig: r.orig, Now: func() time.Time { return r.now },
		State: func(_ context.Context, _, ext string) string { return r.state[ext] }}
	return r
}

func (r *rig) tick(after time.Duration) { r.now = r.now.Add(after); r.d.Tick(context.Background()) }

func (r *rig) contact(phone string) Contact {
	c, err := r.st.GetContact("t1", "k"+phone)
	if err != nil {
		r.t.Fatal(err)
	}
	return c
}

func (r *rig) wantCalls(n int) {
	r.t.Helper()
	if len(r.orig.calls) != n {
		r.t.Fatalf("calls=%v, want %d", r.orig.calls, n)
	}
}

func TestAnsweredCallCompletesCampaignAndFixesCDR(t *testing.T) {
	r := newRig(t, []string{"101"}, "0901111111")
	r.tick(0)
	r.wantCalls(1)
	r.tick(2 * time.Second) // đang gọi: không giao thêm cho cùng nhân viên
	r.wantCalls(1)
	r.d.OnAgentAnswered(r.orig.last)
	if c := r.contact("0901111111"); c.Status != Dialing || c.Dials != 1 {
		t.Fatalf("after agent answer: %+v", c)
	}
	r.d.OnCustomerResult(r.orig.last, "ANSWER", "42")
	// Snapshot AMI có thể ghi sai: CDR phải lấy theo kết quả thật.
	e := contracts.CallEnded{LinkedId: r.orig.last, Disposition: "ANSWERED", Direction: "internal", Caller: "0901111111"}
	if !r.d.OnCallEnded(&e) || e.Direction != "outbound" || e.Caller != "101" || e.Callee != "0901111111" || e.AgentExt != "101" || e.Billsec != 42 {
		t.Fatalf("cdr=%+v", e)
	}
	r.tick(time.Second)
	st, _ := r.st.Stats("c1")
	if camp, _ := r.st.GetCampaign("t1", "c1"); camp.Status != Completed || st.Connected != 1 || st.Dials != 1 {
		t.Fatalf("status=%s stats=%+v", camp.Status, st)
	}
}

func TestCustomerNoAnswerRetriesThenUnreachable(t *testing.T) {
	r := newRig(t, []string{"101"}, "0901111111")
	for i := 1; i <= 2; i++ {
		r.tick(0)
		r.wantCalls(i)
		r.d.OnAgentAnswered(r.orig.last)
		r.d.OnCustomerResult(r.orig.last, "NOANSWER", "")
		e := contracts.CallEnded{LinkedId: r.orig.last, Disposition: "ANSWERED", Billsec: 20}
		if !r.d.OnCallEnded(&e) || e.Disposition != "NO_ANSWER" || e.Billsec != 0 {
			t.Fatalf("cdr=%+v", e)
		}
		if i == 1 {
			r.tick(29 * time.Minute) // chưa tới giờ thử lại
			r.wantCalls(1)
			r.now = r.now.Add(time.Minute)
		}
	}
	if c := r.contact("0901111111"); c.Status != Unreachable || c.Attempts != 2 {
		t.Fatalf("contact=%+v", c)
	}
}

func TestAgentMissDoesNotCountAttempt(t *testing.T) {
	r := newRig(t, []string{"101"}, "0901111111")
	r.tick(0)
	if r.d.OnCallEnded(&contracts.CallEnded{LinkedId: r.orig.last}) {
		t.Fatal("agent miss must not create a CDR")
	}
	if c := r.contact("0901111111"); c.Status != Pending || c.Attempts != 0 || c.Dials != 0 {
		t.Fatalf("contact=%+v", c)
	}
	r.tick(59 * time.Second)
	r.wantCalls(1)
	r.tick(2 * time.Second)
	r.wantCalls(2)
}

func TestSkipsUnavailableAgentsAndOutOfHours(t *testing.T) {
	r := newRig(t, []string{"101", "102", "103"}, "0901111111", "0902222222", "0903333333")
	r.state["101"], r.state["103"] = "busy", "break"
	r.tick(0)
	if len(r.orig.calls) != 1 || r.orig.calls[0] != "102>0901111111" {
		t.Fatalf("calls=%v", r.orig.calls)
	}
	r.state["101"] = "available"
	r.now = time.Date(2026, 12, 21, 17, 0, 0, 0, VN)
	r.tick(0)
	r.now = time.Date(2026, 12, 20, 9, 0, 0, 0, VN) // Chủ nhật
	r.tick(0)
	r.wantCalls(1)
}

func TestBlockedAndDoNotCallAcrossCampaigns(t *testing.T) {
	r := newRig(t, []string{"101"}, "0901111111", "0902222222", "0903333333")
	r.d.Blocked = func(_, phone string) bool { return phone == "0901111111" }
	_, _ = r.st.AddContacts([]Contact{{ID: "old", TenantID: "t1", CampaignID: "other", Phone: "0902222222", Status: Blocked, Outcome: "dnc"}})
	r.tick(0)
	if len(r.orig.calls) != 1 || r.orig.calls[0] != "101>0903333333" {
		t.Fatalf("calls=%v", r.orig.calls)
	}
	if r.contact("0901111111").Status != Blocked || r.contact("0902222222").Status != Blocked {
		t.Fatal("blocked numbers must be marked")
	}
}

func TestCallbackPrefersAgentThenFallsBack(t *testing.T) {
	r := newRig(t, []string{"101", "102"}, "0901111111")
	c := r.contact("0901111111")
	c.Status, c.PreferAgent, c.NextAt = Callback, "102", r.now.Add(time.Hour)
	_, _ = r.st.UpdateContact(c, Pending)
	r.tick(59 * time.Minute)
	r.wantCalls(0)
	r.state["102"] = "offline"
	r.tick(2 * time.Minute)
	r.wantCalls(0) // chờ đúng nhân viên đã hẹn
	r.tick(15 * time.Minute)
	if len(r.orig.calls) != 1 || r.orig.calls[0] != "101>0901111111" {
		t.Fatalf("calls=%v", r.orig.calls)
	}
}

func TestOriginateErrorReleasesContact(t *testing.T) {
	r := newRig(t, []string{"101"}, "0901111111")
	r.orig.err = errors.New("ami down")
	r.tick(0)
	if c := r.contact("0901111111"); c.Status != Pending || c.LinkedID != "" {
		t.Fatalf("contact=%+v", c)
	}
	r.orig.err = nil
	r.tick(10 * time.Second)
	r.wantCalls(1)
	r.tick(21 * time.Second)
	r.wantCalls(2)
}

func TestLostEventsAreReaped(t *testing.T) {
	r := newRig(t, []string{"101", "102"}, "0901111111", "0902222222")
	r.state["102"] = "offline"
	r.tick(0)
	first := r.orig.last
	r.state["101"] = "busy"
	r.d.OnAgentAnswered(first)
	r.tick(time.Hour) // cuộc gọi dài vẫn giữ nguyên
	if r.contact("0901111111").Status != Dialing {
		t.Fatal("active call must not be reaped")
	}
	r.state["101"] = "available"
	r.tick(time.Second)
	r.tick(19 * time.Second)
	if r.contact("0901111111").Status != Dialing {
		t.Fatal("reaped before grace")
	}
	r.tick(2 * time.Second)
	if c := r.contact("0901111111"); c.Status != Answered || c.LastResult != "UNKNOWN" || c.ConnectedAt != nil {
		t.Fatalf("contact=%+v", c)
	}
}

func TestNormalizePhone(t *testing.T) {
	for in, want := range map[string]string{
		"0901 234 567": "0901234567", "+84 901.234.567": "0901234567", "84901234567": "0901234567",
		"(028) 3822-1234": "02838221234", "101": "101", "901234567": "0901234567",
	} {
		if got, ok := NormalizePhone(in); !ok || got != want {
			t.Errorf("NormalizePhone(%q)=%q,%v", in, got, ok)
		}
	}
	for _, in := range []string{"", "abc", "1900", "0901234567,1", "09012345678901", "113\r\nAction: x"} {
		if got, ok := NormalizePhone(in); ok {
			t.Errorf("NormalizePhone(%q) accepted as %q", in, got)
		}
	}
}
