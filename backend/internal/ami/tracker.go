package ami

import (
	"strings"
	"time"

	"github.com/phucnad9121/kallo/backend/internal/contracts"
)

// DomainEvent là sự kiện miền phát ra từ CallTracker (CallRinging, CallAnswered, CallEnded).
type DomainEvent struct {
	Type    string
	Payload any
}

type callState struct {
	linkedID    string
	direction   string
	caller      string
	callee      string
	agentExt    string
	queue       string
	disposition string
	ringingSent bool
	answered    bool
	abandoned   bool
	channels    map[string]bool
	startedAt   time.Time
	answeredAt  time.Time
	recording   string
}

// CallTracker gom chuỗi sự kiện AMI theo Linkedid để dựng vòng đời cuộc gọi.
type CallTracker struct {
	calls map[string]*callState
	now   func() time.Time
}

func NewCallTracker() *CallTracker {
	return &CallTracker{
		calls: make(map[string]*callState),
		now:   func() time.Time { return time.Now().UTC() },
	}
}

// Handle xử lý một gói tin AMI và trả về các sự kiện miền phát sinh (nếu có).
func (t *CallTracker) Handle(msg Message) []DomainEvent {
	linkedID := msg["Linkedid"]
	if linkedID == "" {
		return nil
	}
	ev := msg["Event"]
	cs := t.getOrCreate(linkedID)

	var out []DomainEvent
	switch ev {
	case "Newchannel":
		if ch := msg["Channel"]; ch != "" {
			cs.channels[ch] = true
		}
		if cs.caller == "" && msg["CallerIDNum"] != "" {
			cs.caller = msg["CallerIDNum"]
		}
		if cs.callee == "" && msg["Exten"] != "" && msg["Exten"] != "s" {
			cs.callee = msg["Exten"]
		}

	case "DialBegin":
		if ch := msg["DestChannel"]; ch != "" {
			cs.channels[ch] = true
		}
		if cs.caller == "" && msg["CallerIDNum"] != "" {
			cs.caller = msg["CallerIDNum"]
		}
		if msg["DestCallerIDNum"] != "" {
			cs.callee = msg["DestCallerIDNum"]
		}
		if !cs.ringingSent {
			cs.ringingSent = true
			out = append(out, DomainEvent{
				Type: "call.ringing",
				Payload: contracts.CallRinging{
					LinkedId:  cs.linkedID,
					Direction: cs.direction,
					Caller:    cs.caller,
					Callee:    cs.callee,
					Queue:     cs.queue,
				},
			})
		}

	case "DialEnd":
		switch msg["DialStatus"] {
		case "ANSWER":
			if !cs.answered {
				cs.answered = true
				cs.disposition = "ANSWERED"
				cs.answeredAt = t.now()
				if cs.agentExt == "" {
					cs.agentExt = extractExt(msg["DestChannel"], cs.callee)
				}
				out = append(out, DomainEvent{
					Type: "call.answered",
					Payload: contracts.CallAnswered{
						LinkedId:   cs.linkedID,
						AgentExt:   cs.agentExt,
						Queue:      cs.queue,
						AnsweredAt: cs.answeredAt.Format(time.RFC3339),
					},
				})
			}
		case "NOANSWER":
			if !cs.answered {
				cs.disposition = "NO_ANSWER"
			}
		case "BUSY":
			if !cs.answered {
				cs.disposition = "BUSY"
			}
		default:
			if !cs.answered && cs.disposition == "" {
				cs.disposition = "FAILED"
			}
		}

	case "Hangup":
		delete(cs.channels, msg["Channel"])
		if len(cs.channels) == 0 {
			out = append(out, t.finalize(cs))
			delete(t.calls, linkedID)
		}

	default:
		out = append(out, t.handleExtended(cs, msg)...)
	}
	return out
}

func (t *CallTracker) getOrCreate(linkedID string) *callState {
	cs, ok := t.calls[linkedID]
	if !ok {
		cs = &callState{
			linkedID:  linkedID,
			direction: "internal",
			channels:  make(map[string]bool),
			startedAt: t.now(),
		}
		t.calls[linkedID] = cs
	}
	return cs
}

func (t *CallTracker) finalize(cs *callState) DomainEvent {
	endedAt := t.now()
	disp := cs.disposition
	if disp == "" {
		if cs.abandoned {
			disp = "ABANDONED"
		} else if cs.answered {
			disp = "ANSWERED"
		} else {
			disp = "NO_ANSWER"
		}
	}
	dur := int(endedAt.Sub(cs.startedAt).Seconds())
	if dur < 0 {
		dur = 0
	}
	bill := 0
	if cs.answered {
		bill = int(endedAt.Sub(cs.answeredAt).Seconds())
		if bill < 0 {
			bill = 0
		}
	}
	return DomainEvent{
		Type: "call.ended",
		Payload: contracts.CallEnded{
			LinkedId:      cs.linkedID,
			Direction:     cs.direction,
			Caller:        cs.caller,
			Callee:        cs.callee,
			AgentExt:      cs.agentExt,
			Queue:         cs.queue,
			Disposition:   disp,
			Duration:      dur,
			Billsec:       bill,
			RecordingPath: cs.recording,
			EndedAt:       endedAt.Format(time.RFC3339),
		},
	}
}

// handleExtended xử lý các sự kiện mở rộng: IVR, Queue, Abandon, Hold và BlindTransfer.
func (t *CallTracker) handleExtended(cs *callState, msg Message) []DomainEvent {
	var out []DomainEvent
	switch msg["Event"] {
	case "QueueCallerJoin":
		cs.direction = "inbound"
		if q := msg["Queue"]; q != "" {
			cs.queue = q
		}
		if !cs.ringingSent {
			cs.ringingSent = true
			out = append(out, DomainEvent{
				Type: "call.ringing",
				Payload: contracts.CallRinging{
					LinkedId:  cs.linkedID,
					Direction: cs.direction,
					Caller:    cs.caller,
					Callee:    cs.callee,
					Queue:     cs.queue,
				},
			})
		}

	case "AgentCalled":
		if ch := msg["DestChannel"]; ch != "" {
			cs.channels[ch] = true
		}

	case "AgentConnect":
		if ch := msg["DestChannel"]; ch != "" {
			cs.channels[ch] = true
		}
		if !cs.answered {
			cs.answered = true
			cs.disposition = "ANSWERED"
			cs.answeredAt = t.now()
			cs.agentExt = extractExt(msg["Interface"], extractExt(msg["DestChannel"], cs.callee))
			out = append(out, DomainEvent{
				Type: "call.answered",
				Payload: contracts.CallAnswered{
					LinkedId:   cs.linkedID,
					AgentExt:   cs.agentExt,
					Queue:      cs.queue,
					AnsweredAt: cs.answeredAt.Format(time.RFC3339),
				},
			})
		}

	case "QueueCallerAbandon":
		if !cs.answered {
			cs.abandoned = true
			cs.disposition = "ABANDONED"
		}

	case "BlindTransfer":
		if ext := msg["Extension"]; ext != "" {
			cs.callee = ext
			cs.agentExt = ext
		}
	}
	return out
}

func extractExt(channel, fallback string) string {
	// Ví dụ "PJSIP/102-00000002" -> "102"
	if idx := strings.IndexByte(channel, '/'); idx >= 0 {
		rest := channel[idx+1:]
		if dash := strings.IndexByte(rest, '-'); dash > 0 {
			return rest[:dash]
		}
		return rest
	}
	return fallback
}
