package realtime

import (
	"context"
	"encoding/json"
	"net/http"
	"net/http/httptest"
	"testing"
	"time"

	"github.com/phucnad9121/kallo/backend/internal/auth"
	"github.com/phucnad9121/kallo/backend/internal/contracts"
)

func TestPresenceTTLExpiryTransitionsToOffline(t *testing.T) {
	now := time.Date(2026, 12, 12, 5, 0, 0, 0, time.UTC)
	kv := NewMemoryKV()
	kv.Now = func() time.Time { return now }

	tm := auth.NewTokenManager("ws-secret")
	hub := NewHub()
	bridge := NewEventBridge(hub)
	svc := NewPresenceService(kv, bridge, 10*time.Second)

	mux := http.NewServeMux()
	mux.HandleFunc("GET /ws", hub.ServeWS(tm))
	srv := httptest.NewServer(mux)
	defer srv.Close()

	tok, _ := tm.Sign(auth.Claims{Sub: "sup", TenantID: "t1", Role: "supervisor"}, time.Hour)
	client, _ := dialTestWS(t, srv.URL, tok)
	defer client.conn.Close()
	for i := 0; i < 50 && hub.RoomSize("t1") == 0; i++ {
		time.Sleep(10 * time.Millisecond)
	}

	ctx := context.Background()
	if err := svc.SetStatus(ctx, "t1", contracts.AgentPresence{AgentId: "a1", Extension: "101", Status: "available"}); err != nil {
		t.Fatalf("SetStatus available: %v", err)
	}

	// Nhận sự kiện agent.status = available
	_, raw1, err := client.readFrame(t, time.Second)
	if err != nil {
		t.Fatalf("readFrame 1: %v", err)
	}
	var env1 struct {
		Type    string                  `json:"type"`
		Payload contracts.AgentPresence `json:"payload"`
	}
	_ = json.Unmarshal(raw1, &env1)
	if env1.Type != "agent.status" || env1.Payload.Status != "available" {
		t.Fatalf("unexpected event 1: %+v", env1)
	}

	// Tua đồng hồ qua hạn TTL -> agent mất kết nối -> offline
	now = now.Add(15 * time.Second)
	if st := svc.GetStatus(ctx, "t1", "a1", "101"); st.Status != "offline" {
		t.Fatalf("GetStatus after TTL = %s, want offline", st.Status)
	}
	if n := svc.SweepExpired(ctx); n != 1 {
		t.Fatalf("SweepExpired = %d, want 1", n)
	}

	_, raw2, err := client.readFrame(t, time.Second)
	if err != nil {
		t.Fatalf("readFrame 2: %v", err)
	}
	var env2 struct {
		Type    string                  `json:"type"`
		Payload contracts.AgentPresence `json:"payload"`
	}
	_ = json.Unmarshal(raw2, &env2)
	if env2.Type != "agent.status" || env2.Payload.Status != "offline" {
		t.Fatalf("unexpected event 2: %+v", env2)
	}
}
