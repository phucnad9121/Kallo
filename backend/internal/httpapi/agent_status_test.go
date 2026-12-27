package httpapi

import (
	"context"
	"encoding/json"
	"net/http"
	"net/http/httptest"
	"strings"
	"testing"
	"time"

	"github.com/phucnad9121/kallo/backend/internal/auth"
	"github.com/phucnad9121/kallo/backend/internal/contracts"
	"github.com/phucnad9121/kallo/backend/internal/realtime"
	"github.com/phucnad9121/kallo/backend/internal/repository"
)

type fakeQueuePauser struct {
	calls []struct {
		ext    string
		paused bool
		reason string
	}
}

func (f *fakeQueuePauser) QueuePause(_ context.Context, ext string, paused bool, reason string) error {
	f.calls = append(f.calls, struct {
		ext    string
		paused bool
		reason string
	}{ext: ext, paused: paused, reason: reason})
	return nil
}

func TestAgentStatusSyncsPresenceAndQueuePause(t *testing.T) {
	tm := auth.NewTokenManager("test-secret")
	agentTok, _ := tm.Sign(auth.Claims{Sub: "agent-1", TenantID: "t1", Role: "agent"}, time.Hour)

	kv := realtime.NewMemoryKV()
	hub := realtime.NewHub()
	presence := realtime.NewPresenceService(kv, realtime.NewEventBridge(hub), 30*time.Second)
	pauser := &fakeQueuePauser{}

	store := repository.NewMemoryStore()
	store.SetAgentExtension("t1", "agent-1", "101")
	srv := NewServer(nil, WithStore(store), WithTokenManager(tm), WithHub(hub), WithPresence(presence), WithQueuePauser(pauser))

	// 1. Agent chuyển sang nghỉ (break) -> paused=true ở cả Redis Presence và QueuePause
	reqBreak := httptest.NewRequest(http.MethodPost, "/api/v1/agents/status", strings.NewReader(`{"extension":"101","status":"break"}`))
	reqBreak.Header.Set("Authorization", "Bearer "+agentTok)
	recBreak := httptest.NewRecorder()
	srv.ServeHTTP(recBreak, reqBreak)
	if recBreak.Code != http.StatusOK {
		t.Fatalf("break status = %d, want 200: %s", recBreak.Code, recBreak.Body.String())
	}
	var gotBreak contracts.AgentPresence
	_ = json.NewDecoder(recBreak.Body).Decode(&gotBreak)
	if gotBreak.Status != "break" || !gotBreak.Paused {
		t.Fatalf("expected break & paused=true, got %+v", gotBreak)
	}
	stored := presence.GetStatus(context.Background(), "t1", "agent-1", "101")
	if stored.Status != "break" || !stored.Paused {
		t.Fatalf("presence in KV not updated: %+v", stored)
	}
	if len(pauser.calls) != 1 || pauser.calls[0].ext != "101@t1.kallo.local" || !pauser.calls[0].paused {
		t.Fatalf("expected QueuePause(101, true), got %+v", pauser.calls)
	}

	// 2. Agent chuyển lại sẵn sàng (available) -> paused=false ở cả hai nơi
	reqAvail := httptest.NewRequest(http.MethodPost, "/api/v1/agents/status", strings.NewReader(`{"extension":"101","status":"available"}`))
	reqAvail.Header.Set("Authorization", "Bearer "+agentTok)
	recAvail := httptest.NewRecorder()
	srv.ServeHTTP(recAvail, reqAvail)
	if recAvail.Code != http.StatusOK {
		t.Fatalf("available status = %d, want 200", recAvail.Code)
	}
	stored2 := presence.GetStatus(context.Background(), "t1", "agent-1", "101")
	if stored2.Status != "available" || stored2.Paused {
		t.Fatalf("presence in KV not available: %+v", stored2)
	}
	if len(pauser.calls) != 2 || pauser.calls[1].paused {
		t.Fatalf("expected QueuePause(101, false), got %+v", pauser.calls)
	}
}

// Nhân viên chỉ đổi được trạng thái máy nhánh của mình; giám sát và quản trị đổi được mọi máy.
func TestAgentStatusOwnExtensionOnly(t *testing.T) {
	tm := auth.NewTokenManager("test-secret")
	store := repository.NewMemoryStore()
	store.SetAgentExtension("t1", "u-agent", "101")
	pauser := &fakeQueuePauser{}
	srv := NewServer(nil, WithStore(store), WithTokenManager(tm), WithQueuePauser(pauser))

	for _, c := range []struct {
		name, sub, role, ext string
		code                 int
	}{
		{"máy của mình", "u-agent", "agent", "101", http.StatusOK},
		{"máy người khác", "u-agent", "agent", "102", http.StatusForbidden},
		{"chưa được gán máy", "u-new", "agent", "101", http.StatusForbidden},
		{"giám sát", "u-sup", "supervisor", "102", http.StatusOK},
		{"quản trị", "u-admin", "admin", "102", http.StatusOK},
	} {
		pauser.calls = nil
		tok, _ := tm.Sign(auth.Claims{Sub: c.sub, TenantID: "t1", Role: c.role}, time.Hour)
		req := httptest.NewRequest(http.MethodPost, "/api/v1/agents/status", strings.NewReader(`{"extension":"`+c.ext+`","status":"break"}`))
		req.Header.Set("Authorization", "Bearer "+tok)
		rec := httptest.NewRecorder()
		srv.ServeHTTP(rec, req)
		if rec.Code != c.code {
			t.Errorf("%s: mong đợi %d, nhận %d %s", c.name, c.code, rec.Code, rec.Body.String())
		}
		if synced := len(pauser.calls) > 0; synced != (c.code == http.StatusOK) {
			t.Errorf("%s: đồng bộ sang Asterisk = %v", c.name, synced)
		}
	}
}
