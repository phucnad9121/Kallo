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

	srv := NewServer(nil, WithTokenManager(tm), WithHub(hub), WithPresence(presence), WithQueuePauser(pauser))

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
