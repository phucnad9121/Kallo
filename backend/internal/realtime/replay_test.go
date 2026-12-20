package realtime

import (
	"bytes"
	"testing"
)

func TestReconnectReplaysOnlyActiveTenantCalls(t *testing.T) {
	h := NewHub()
	h.Broadcast("acme", []byte(`{"type":"call.ringing","payload":{"linked_id":"live","caller":"101","callee":"102"}}`))
	h.Broadcast("acme", []byte(`{"type":"call.answered","payload":{"linked_id":"live","agent_ext":"102"}}`))
	h.Broadcast("acme", []byte(`{"type":"call.ringing","payload":{"linked_id":"gone"}}`))
	h.Broadcast("acme", []byte(`{"type":"call.ended","payload":{"linked_id":"gone"}}`))
	h.Broadcast("other", []byte(`{"type":"call.ringing","payload":{"linked_id":"private"}}`))
	c := &Client{TenantID: "acme", send: make(chan []byte, 1)}
	h.Join(c)
	defer h.Leave(c)
	if len(c.send) != 2 {
		t.Fatalf("replay count %d", len(c.send))
	}
	first, second := <-c.send, <-c.send
	if !bytes.Contains(first, []byte(`"call.ringing"`)) || !bytes.Contains(second, []byte(`"call.answered"`)) {
		t.Fatal("replay order")
	}
	if bytes.Contains(first, []byte("private")) || bytes.Contains(first, []byte("gone")) {
		t.Fatal("stale or cross-tenant call")
	}
	h.Broadcast("acme", []byte(`{"type":"call.ended","payload":{"linked_id":"live"}}`))
	if len(h.calls) != 1 {
		t.Fatal("ended state retained")
	}
}
