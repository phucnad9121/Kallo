package ami

import (
	"os"
	"path/filepath"
	"testing"

	"github.com/phucnad9121/kallo/backend/internal/contracts"
)

func replayFixture(t *testing.T, name string) []DomainEvent {
	t.Helper()
	path := filepath.Join("..", "..", "..", "testdata", "ami", name)
	f, err := os.Open(path)
	if err != nil {
		t.Fatalf("open fixture %s: %v", name, err)
	}
	defer f.Close()

	msgs, err := ParseStream(f)
	if err != nil {
		t.Fatalf("parse fixture %s: %v", name, err)
	}
	tracker := NewCallTracker()
	var events []DomainEvent
	for _, m := range msgs {
		events = append(events, tracker.Handle(m)...)
	}
	return events
}

func TestCallTrackerInternalAnswered(t *testing.T) {
	events := replayFixture(t, "01-internal-answered.ami")
	if len(events) != 3 {
		t.Fatalf("expected 3 domain events (ringing, answered, ended), got %d: %+v", len(events), events)
	}
	if events[0].Type != "call.ringing" || events[1].Type != "call.answered" || events[2].Type != "call.ended" {
		t.Fatalf("unexpected sequence: %s -> %s -> %s", events[0].Type, events[1].Type, events[2].Type)
	}
	ended := events[2].Payload.(contracts.CallEnded)
	if ended.Caller != "101" || ended.Callee != "102" || ended.Disposition != "ANSWERED" {
		t.Fatalf("unexpected CallEnded: %+v", ended)
	}
}
