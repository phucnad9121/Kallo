package ami

import (
	"testing"

	"github.com/phucnad9121/kallo/backend/internal/contracts"
)

func endedOf(t *testing.T, msgs []Message) contracts.CallEnded {
	t.Helper()
	tr := NewCallTracker()
	for _, m := range msgs {
		for _, de := range tr.Handle(m) {
			if de.Type == "call.ended" {
				return de.Payload.(contracts.CallEnded)
			}
		}
	}
	t.Fatal("không có call.ended")
	return contracts.CallEnded{}
}

func trace(linked, channel, callID string) Message {
	return Message{"Event": "UserEvent", "UserEvent": "KalloCallTrace", "Linkedid": linked, "Channel": channel, "SipCallId": callID}
}

// Gọi đến từ trunk, máy nhánh 121 nghe: lấy Call-ID chân trình duyệt của 121, không lấy chân trunk.
func TestSipCallIDInboundAnsweredUsesAgentLeg(t *testing.T) {
	trunk, agent := "PJSIP/viettel-trunk-00000001", "PJSIP/121@acme.kallo.local-00000002"
	ended := endedOf(t, []Message{
		{"Event": "Newchannel", "Linkedid": "L1", "Channel": trunk, "CallerIDNum": "0901234567", "Exten": "02873001234"},
		trace("L1", trunk, "trunk-call@carrier"),
		{"Event": "DialBegin", "Linkedid": "L1", "Channel": trunk, "DestChannel": agent, "DestCallerIDNum": "121"},
		trace("L1", agent, "browser-121@kallo"),
		{"Event": "DialEnd", "Linkedid": "L1", "Channel": trunk, "DestChannel": agent, "DialStatus": "ANSWER"},
		{"Event": "Hangup", "Linkedid": "L1", "Channel": agent},
		{"Event": "Hangup", "Linkedid": "L1", "Channel": trunk},
	})
	if ended.AgentExt != "121" || ended.SipCallId != "browser-121@kallo" {
		t.Fatalf("agent=%q sip_call_id=%q, muốn 121 / browser-121@kallo", ended.AgentExt, ended.SipCallId)
	}
}

// Gọi ra từ 121, đầu bên kia không nghe: vẫn lấy chân trình duyệt của người gọi.
func TestSipCallIDOutboundUnansweredUsesCallerLeg(t *testing.T) {
	caller, trunk := "PJSIP/121@acme.kallo.local-00000003", "PJSIP/viettel-trunk-00000004"
	ended := endedOf(t, []Message{
		{"Event": "Newchannel", "Linkedid": "L2", "Channel": caller, "CallerIDNum": "121", "Exten": "0901234567"},
		trace("L2", caller, "browser-out@kallo"),
		{"Event": "DialBegin", "Linkedid": "L2", "Channel": caller, "DestChannel": trunk, "DestCallerIDNum": "0901234567"},
		{"Event": "DialEnd", "Linkedid": "L2", "Channel": caller, "DestChannel": trunk, "DialStatus": "NOANSWER"},
		{"Event": "Hangup", "Linkedid": "L2", "Channel": trunk},
		{"Event": "Hangup", "Linkedid": "L2", "Channel": caller},
	})
	if ended.SipCallId != "browser-out@kallo" {
		t.Fatalf("sip_call_id=%q, muốn browser-out@kallo", ended.SipCallId)
	}
}

// Không có trace nào (kênh không phải PJSIP, hoặc dialplan cũ): trường để trống, không lỗi.
func TestSipCallIDEmptyWithoutTrace(t *testing.T) {
	ch := "PJSIP/101@acme.kallo.local-00000005"
	ended := endedOf(t, []Message{
		{"Event": "Newchannel", "Linkedid": "L3", "Channel": ch, "CallerIDNum": "101", "Exten": "102"},
		{"Event": "Hangup", "Linkedid": "L3", "Channel": ch},
	})
	if ended.SipCallId != "" {
		t.Fatalf("sip_call_id=%q, muốn rỗng", ended.SipCallId)
	}
}

// Trace tới sau khi cuộc gọi đã kết thúc không được tạo lại trạng thái treo trong bộ nhớ.
func TestLateTraceDoesNotRecreateCall(t *testing.T) {
	tr := NewCallTracker()
	ch := "PJSIP/101@acme.kallo.local-00000006"
	tr.Handle(Message{"Event": "Newchannel", "Linkedid": "L4", "Channel": ch, "CallerIDNum": "101", "Exten": "102"})
	tr.Handle(Message{"Event": "Hangup", "Linkedid": "L4", "Channel": ch})
	tr.Handle(trace("L4", ch, "late@kallo"))
	if _, ok := tr.calls["L4"]; ok {
		t.Fatal("trace muộn đã tạo lại cuộc gọi L4")
	}
}
