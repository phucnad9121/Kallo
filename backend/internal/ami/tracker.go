package ami

import (
	"strings"
	"time"

	"github.com/phucnad9121/kallo/backend/internal/contracts"

	"github.com/phucnad9121/kallo/backend/internal/tenancy"
)

// DomainEvent là sự kiện miền phát ra từ CallTracker (CallRinging, CallAnswered, CallEnded).
type DomainEvent struct {
	Type     string
	TenantID string // tenant của cuộc gọi, tách từ tên kênh PJSIP "<số>@<tenant>.<suffix>"
	Payload  any
}

type callState struct {
	tenantID    string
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
	// sipCallIDs: SIP Call-ID của từng chân PJSIP theo số máy nhánh, từ UserEvent KalloCallTrace.
	sipCallIDs   map[string]string
	firstSipCall string
	// origin là kênh khởi tạo cuộc gọi; trunkOut: máy nhánh đã gọi ra trunk; queued: đã vào hàng đợi.
	origin   string
	trunkOut bool
	queued   bool
}

// addChannel ghi nhận kênh tham gia và suy ra chiều gọi: bắt đầu từ trunk hoặc vào hàng đợi là gọi vào,
// máy nhánh gọi ra trunk là gọi ra, còn lại là nội bộ. Kênh khởi tạo có Uniqueid trùng Linkedid.
func (cs *callState) addChannel(ch string, isOrigin bool) {
	if ch == "" {
		return
	}
	cs.channels[ch] = true
	if cs.origin == "" || isOrigin {
		cs.origin = ch
	}
	if isTrunkChannel(ch) {
		cs.trunkOut = true
	}
	switch {
	case isTrunkChannel(cs.origin) || cs.queued:
		cs.direction = "inbound"
	case cs.trunkOut:
		cs.direction = "outbound"
	default:
		cs.direction = "internal"
	}
}

// isTrunkChannel: kênh PJSIP không phải máy nhánh (máy nhánh luôn là số, có thể kèm @<domain tenant>).
func isTrunkChannel(ch string) bool {
	_, user, ok := tenancy.ParseChannel(ch)
	return ok && strings.Trim(user, "0123456789") != ""
}

// CallTracker gom chuỗi sự kiện AMI theo Linkedid để dựng vòng đời cuộc gọi.
type CallTracker struct {
	calls        map[string]*callState
	now          func() time.Time
	snapshotID   string
	snapshotRows int
	snapshotSeen map[string]bool
	snapshotGone map[string]bool
}

func NewCallTracker() *CallTracker {
	return &CallTracker{
		calls: make(map[string]*callState),
		now:   func() time.Time { return time.Now().UTC() },
	}
}

// Handle xử lý một gói tin AMI và trả về các sự kiện miền phát sinh (nếu có).
func (t *CallTracker) Handle(msg Message) []DomainEvent {
	if out, handled := t.handleSnapshot(msg); handled {
		return out
	}
	linkedID := msg["Linkedid"]
	if linkedID == "" {
		return nil
	}
	ev := msg["Event"]
	// Hangup hoặc trace tới sau khi cuộc gọi đã kết thúc không được tạo lại trạng thái.
	if (ev == "Hangup" || ev == "UserEvent") && t.calls[linkedID] == nil {
		return nil
	}
	if t.snapshotID != "" {
		if ev == "Hangup" {
			t.snapshotGone[msg["Channel"]] = true
			delete(t.snapshotSeen, msg["Channel"])
		}
		if ev == "Newchannel" || ev == "DialBegin" {
			for _, field := range []string{"Channel", "DestChannel"} {
				if msg[field] != "" {
					t.snapshotSeen[msg[field]] = true
				}
			}
		}
	}
	cs := t.getOrCreate(linkedID)
	// Tenant lấy từ kênh máy nhánh đầu tiên có domain ("PJSIP/101@acme.kallo.local-..."); kênh trunk
	// không có domain nên chờ tới khi cuộc gọi đổ vào máy nhánh.
	if cs.tenantID == "" {
		for _, k := range []string{"Channel", "DestChannel"} {
			if ch := msg[k]; strings.Contains(ch, "@") {
				if tn, _, ok := tenancy.ParseChannel(ch); ok {
					cs.tenantID = tn
					break
				}
			}
		}
	}

	var out []DomainEvent
	defer func() {
		for i := range out {
			out[i].TenantID = cs.tenant()
		}
	}()
	switch ev {
	case "Newchannel":
		cs.addChannel(msg["Channel"], msg["Uniqueid"] == linkedID)
		if cs.caller == "" && msg["CallerIDNum"] != "" {
			cs.caller = msg["CallerIDNum"]
		}
		if cs.callee == "" && msg["Exten"] != "" && msg["Exten"] != "s" {
			cs.callee = msg["Exten"]
		}

	case "DialBegin":
		if cs.origin == "" {
			cs.addChannel(msg["Channel"], false)
		}
		cs.addChannel(msg["DestChannel"], false)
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
				// Chỉ lấy nhân viên từ kênh đích thật; DialEnd suy ra từ snapshot (gọi vào ứng dụng như 600,
				// không có Dial) không có DestChannel và không được gán số ứng dụng làm nhân viên.
				if cs.agentExt == "" && msg["DestChannel"] != "" {
					// Gọi ra trunk: nhân viên là máy nhánh khởi tạo, không phải tên trunk.
					if ch := msg["DestChannel"]; isTrunkChannel(ch) && !isTrunkChannel(cs.origin) {
						cs.agentExt = extractExt(cs.origin, cs.caller)
					} else {
						cs.agentExt = extractExt(ch, cs.callee)
					}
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

	case "UserEvent":
		// Trace do dialplan phát cho chân gọi vào (sub-tenant) và chân máy nhánh được gọi (pre-dial/queue gosub).
		if msg["UserEvent"] == "KalloCallTrace" && msg["SipCallId"] != "" {
			if cs.sipCallIDs == nil {
				cs.sipCallIDs = make(map[string]string)
			}
			if ext := extractExt(msg["Channel"], ""); ext != "" {
				cs.sipCallIDs[ext] = msg["SipCallId"]
			}
			if cs.firstSipCall == "" {
				cs.firstSipCall = msg["SipCallId"]
			}
		}

	case "Hangup":
		delete(cs.channels, msg["Channel"])
		if len(cs.channels) == 0 && t.snapshotID == "" {
			out = append(out, t.finalize(cs))
			delete(t.calls, linkedID)
		}

	default:
		out = append(out, t.handleExtended(cs, msg)...)
	}
	return out
}

// sipCallID chọn chân trình duyệt mà softphone của nhân viên đang giữ: máy nhánh đã nghe máy, máy nhánh
// gọi đi, rồi máy nhánh được gọi (cuộc gọi đến chưa ai nghe); cuối cùng là chân đầu tiên có trace.
func (cs *callState) sipCallID() string {
	for _, ext := range []string{cs.agentExt, cs.caller, cs.callee} {
		if id := cs.sipCallIDs[ext]; ext != "" && id != "" {
			return id
		}
	}
	return cs.firstSipCall
}

func (cs *callState) tenant() string {
	if cs.tenantID == "" {
		return tenancy.Default
	}
	return cs.tenantID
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
			SipCallId:     cs.sipCallID(),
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
		cs.queued, cs.direction = true, "inbound"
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
		cs.addChannel(msg["DestChannel"], false)

	case "AgentConnect":
		cs.addChannel(msg["DestChannel"], false)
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
	// Ví dụ "PJSIP/102@acme.kallo.local-00000002" hoặc "PJSIP/102-00000002" -> "102"
	if _, ext, ok := tenancy.ParseChannel(channel); ok {
		return ext
	}
	if idx := strings.IndexByte(channel, '/'); idx >= 0 {
		rest := channel[idx+1:]
		if dash := strings.IndexByte(rest, '-'); dash > 0 {
			return rest[:dash]
		}
		return rest
	}
	return fallback
}

// PresenceTenant trả tenant của thiết bị trong sự kiện presence (mặc định nếu không xác định được).
func PresenceTenant(msg Message) string {
	if msg["Event"] == "EndpointList" {
		if tenant, _, ok := tenancy.ParseChannel("PJSIP/" + msg["ObjectName"]); ok {
			return tenant
		}
	}
	if t, _, ok := tenancy.ParseChannel(msg["Device"]); ok {
		return t
	}
	return tenancy.Default
}
