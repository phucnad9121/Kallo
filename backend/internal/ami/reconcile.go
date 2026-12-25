package ami

import (
	"strconv"
	"strings"
	"time"
)

// Chỉ snapshot đầy đủ, khớp ActionID mới được phép xóa cuộc gọi không còn trên tổng đài.
func (t *CallTracker) handleSnapshot(msg Message) ([]DomainEvent, bool) {
	switch msg["Event"] {
	case "ChannelSnapshotStarted":
		t.snapshotID = msg["ActionID"]
		t.snapshotRows = 0
		t.snapshotSeen, t.snapshotGone = map[string]bool{}, map[string]bool{}
		return nil, true
	case "CoreShowChannel":
		if t.snapshotID == "" || msg["ActionID"] != t.snapshotID {
			return nil, true
		}
		t.snapshotRows++
		channel, linked := msg["Channel"], msg["Linkedid"]
		if channel == "" || linked == "" || t.snapshotGone[channel] {
			return nil, true
		}
		t.snapshotSeen[channel] = true
		// Dùng cùng đường xác định tenant/caller/callee như sự kiện Newchannel.
		copy := Message{}
		for k, v := range msg {
			copy[k] = v
		}
		copy["Event"] = "Newchannel"
		t.Handle(copy)
		cs := t.calls[linked]
		if duration := channelDuration(msg["Duration"]); duration > 0 {
			start := t.now().Add(-duration)
			if start.Before(cs.startedAt) {
				cs.startedAt = start
			}
		}
		if !cs.ringingSent {
			copy["Event"] = "DialBegin"
		}
		var out []DomainEvent
		if copy["Event"] == "DialBegin" {
			out = append(out, t.Handle(copy)...)
		}
		if msg["ChannelStateDesc"] == "Up" && !cs.answered {
			copy["Event"], copy["DialStatus"] = "DialEnd", "ANSWER"
			// Snapshot không cung cấp thời điểm answer chính xác: không suy từ Duration.
			out = append(out, t.Handle(copy)...)
		}
		// Nhân viên là máy nhánh đang Up khác người gọi; kênh ứng dụng/trunk không có số máy nhánh.
		if ext := extractExt(channel, ""); msg["ChannelStateDesc"] == "Up" && cs.agentExt == "" &&
			ext != cs.caller && isExtNumber(ext) {
			cs.agentExt = ext
		}
		return out, true
	case "CoreShowChannelsComplete":
		if t.snapshotID == "" || msg["ActionID"] != t.snapshotID {
			return nil, true
		}
		count, err := strconv.Atoi(msg["ListItems"])
		if err != nil || count != t.snapshotRows {
			t.snapshotID = ""
			return nil, true
		}
		var out []DomainEvent
		for linked, cs := range t.calls {
			for channel := range cs.channels {
				if !t.snapshotSeen[channel] {
					delete(cs.channels, channel)
				}
			}
			if len(cs.channels) == 0 {
				event := t.finalize(cs)
				event.TenantID = cs.tenant()
				out = append(out, event)
				delete(t.calls, linked)
			}
		}
		t.snapshotID = ""
		return out, true
	}
	return nil, false
}

func channelDuration(value string) time.Duration {
	parts := strings.Split(value, ":")
	if len(parts) != 3 {
		return 0
	}
	var seconds int64
	for _, part := range parts {
		n, err := strconv.ParseInt(part, 10, 32)
		if err != nil || n < 0 {
			return 0
		}
		seconds = seconds*60 + n
	}
	return time.Duration(seconds) * time.Second
}

// isExtNumber: số máy nhánh chỉ gồm chữ số (loại tên trunk như "viettel").
func isExtNumber(s string) bool {
	if s == "" {
		return false
	}
	for _, r := range s {
		if r < '0' || r > '9' {
			return false
		}
	}
	return true
}
