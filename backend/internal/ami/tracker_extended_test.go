package ami

import (
	"testing"

	"github.com/phucnad9121/kallo/backend/internal/contracts"
)

func TestCallTrackerAllSixScenarios(t *testing.T) {
	tests := []struct {
		fixture     string
		wantTypes   []string
		wantDisp    string
		wantQueue   string
		wantAgent   string
	}{
		{
			fixture:   "01-internal-answered.ami",
			wantTypes: []string{"call.ringing", "call.answered", "call.ended"},
			wantDisp:  "ANSWERED",
			wantAgent: "102",
		},
		{
			fixture:   "02-internal-missed.ami",
			wantTypes: []string{"call.ringing", "call.ended"},
			wantDisp:  "NO_ANSWER",
		},
		{
			fixture:   "03-internal-rejected.ami",
			wantTypes: []string{"call.ringing", "call.ended"},
			wantDisp:  "BUSY",
		},
		{
			fixture:   "04-ivr-queue-answered.ami",
			wantTypes: []string{"call.ringing", "call.answered", "call.ended"},
			wantDisp:  "ANSWERED",
			wantQueue: "sales",
			wantAgent: "101",
		},
		{
			fixture:   "05-hold-transfer.ami",
			wantTypes: []string{"call.ringing", "call.answered", "call.ended"},
			wantDisp:  "ANSWERED",
			wantAgent: "103",
		},
		{
			fixture:   "06-hangup-midcall.ami",
			wantTypes: []string{"call.ringing", "call.ended"},
			wantDisp:  "ABANDONED",
			wantQueue: "sales",
		},
	}

	for _, tc := range tests {
		t.Run(tc.fixture, func(t *testing.T) {
			events := replayFixture(t, tc.fixture)
			if len(events) != len(tc.wantTypes) {
				t.Fatalf("got %d events, want %d: %+v", len(events), len(tc.wantTypes), events)
			}
			for i, want := range tc.wantTypes {
				if events[i].Type != want {
					t.Errorf("event[%d] = %s, want %s", i, events[i].Type, want)
				}
			}
			ended := events[len(events)-1].Payload.(contracts.CallEnded)
			if ended.Disposition != tc.wantDisp {
				t.Errorf("disposition = %s, want %s", ended.Disposition, tc.wantDisp)
			}
			if tc.wantQueue != "" && ended.Queue != tc.wantQueue {
				t.Errorf("queue = %s, want %s", ended.Queue, tc.wantQueue)
			}
			if tc.wantAgent != "" && ended.AgentExt != tc.wantAgent {
				t.Errorf("agent = %s, want %s", ended.AgentExt, tc.wantAgent)
			}
		})
	}
}
