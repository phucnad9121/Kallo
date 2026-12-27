package ami

import "testing"

// Chiều gọi quyết định ai là khách, ai là nhân viên khi phân tích AI và thống kê.
func TestCallDirection(t *testing.T) {
	const (
		ext   = "PJSIP/121@acme.kallo.local-00000001"
		ext2  = "PJSIP/122@acme.kallo.local-00000002"
		trunk = "PJSIP/carrier-trunk-00000003"
	)
	newchan := func(ch, uid, num, exten string) Message {
		return Message{"Event": "Newchannel", "Linkedid": "L", "Uniqueid": uid, "Channel": ch, "CallerIDNum": num, "Exten": exten}
	}
	dial := func(from, to string) []Message {
		return []Message{
			{"Event": "DialBegin", "Linkedid": "L", "Channel": from, "DestChannel": to},
			{"Event": "DialEnd", "Linkedid": "L", "Channel": from, "DestChannel": to, "DialStatus": "ANSWER"},
		}
	}
	hangup := func(chs ...string) (out []Message) {
		for _, c := range chs {
			out = append(out, Message{"Event": "Hangup", "Linkedid": "L", "Channel": c})
		}
		return
	}
	join := func(parts ...[]Message) (out []Message) {
		for _, p := range parts {
			out = append(out, p...)
		}
		return
	}
	cases := []struct {
		name, direction, agent string
		msgs                   []Message
	}{
		{"gọi ra số ngoài", "outbound", "121", join([]Message{newchan(ext, "L", "121", "0901234567"), newchan(trunk, "L2", "", "")}, dial(ext, trunk), hangup(trunk, ext))},
		{"gọi vào thẳng máy nhánh", "inbound", "121", join([]Message{newchan(trunk, "L", "0901234567", "19001234"), newchan(ext, "L2", "", "")}, dial(trunk, ext), hangup(ext, trunk))},
		{"nội bộ", "internal", "122", join([]Message{newchan(ext, "L", "121", "122"), newchan(ext2, "L2", "", "")}, dial(ext, ext2), hangup(ext2, ext))},
		{"sự kiện tới lệch thứ tự", "inbound", "121", join([]Message{newchan(ext, "L2", "", ""), newchan(trunk, "L", "0901234567", "19001234")}, dial(trunk, ext), hangup(ext, trunk))},
		{"vào hàng đợi rồi nối máy", "inbound", "122", []Message{
			newchan(ext, "L", "121", "1900"),
			{"Event": "QueueCallerJoin", "Linkedid": "L", "Queue": "sales", "Channel": ext},
			{"Event": "AgentCalled", "Linkedid": "L", "DestChannel": ext2},
			{"Event": "AgentConnect", "Linkedid": "L", "DestChannel": ext2, "Interface": "PJSIP/122@acme.kallo.local"},
			{"Event": "Hangup", "Linkedid": "L", "Channel": ext2},
			{"Event": "Hangup", "Linkedid": "L", "Channel": ext},
		}},
	}
	for _, c := range cases {
		t.Run(c.name, func(t *testing.T) {
			e := endedOf(t, c.msgs)
			if e.Direction != c.direction || e.AgentExt != c.agent {
				t.Fatalf("direction=%q agent=%q, muốn %q / %q", e.Direction, e.AgentExt, c.direction, c.agent)
			}
		})
	}
}
