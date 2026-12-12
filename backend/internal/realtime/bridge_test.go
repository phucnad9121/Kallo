package realtime

import (
	"encoding/json"
	"net/http"
	"net/http/httptest"
	"testing"
	"time"

	"github.com/phucnad9121/kallo/backend/internal/ami"
	"github.com/phucnad9121/kallo/backend/internal/auth"
	"github.com/phucnad9121/kallo/backend/internal/contracts"
)

func TestEventBridgeMatchesSchema(t *testing.T) {
	tm := auth.NewTokenManager("ws-secret")
	hub := NewHub()
	bridge := NewEventBridge(hub)
	fixedTime := time.Date(2026, 12, 12, 4, 0, 0, 0, time.UTC)
	bridge.now = func() time.Time { return fixedTime }

	mux := http.NewServeMux()
	mux.HandleFunc("GET /ws", hub.ServeWS(tm))
	srv := httptest.NewServer(mux)
	defer srv.Close()

	tok, _ := tm.Sign(auth.Claims{Sub: "u1", TenantID: "t1", Role: "supervisor"}, time.Hour)
	client, _ := dialTestWS(t, srv.URL, tok)
	defer client.conn.Close()

	for i := 0; i < 50 && hub.RoomSize("t1") == 0; i++ {
		time.Sleep(10 * time.Millisecond)
	}

	err := bridge.PublishDomainEvent("t1", ami.DomainEvent{
		Type: "call.ringing",
		Payload: contracts.CallRinging{
			LinkedId:  "1733900001.1",
			Direction: "internal",
			Caller:    "101",
			Callee:    "102",
		},
	})
	if err != nil {
		t.Fatalf("PublishDomainEvent: %v", err)
	}

	op, raw, err := client.readFrame(t, time.Second)
	if err != nil || op != opText {
		t.Fatalf("readFrame: op=%d err=%v", op, err)
	}

	var got map[string]any
	if err := json.Unmarshal(raw, &got); err != nil {
		t.Fatalf("unmarshal ws json: %v", err)
	}
	if got["type"] != "call.ringing" || got["tenant_id"] != "t1" || got["timestamp"] != "2026-12-12T04:00:00Z" {
		t.Fatalf("envelope mismatch: %+v", got)
	}
	payload, ok := got["payload"].(map[string]any)
	if !ok || payload["linked_id"] != "1733900001.1" || payload["caller"] != "101" || payload["callee"] != "102" {
		t.Fatalf("payload mismatch: %+v", got["payload"])
	}
}
