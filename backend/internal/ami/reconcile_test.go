package ami

import "testing"

func TestSnapshotReconcilesOnlyCompleteMatchingList(t *testing.T) {
	tracker := NewCallTracker()
	tracker.Handle(Message{"Event": "Newchannel", "Linkedid": "old", "Channel": "PJSIP/101@acme.kallo.local-1"})
	tracker.Handle(Message{"Event": "ChannelSnapshotStarted", "ActionID": "new"})
	if out := tracker.Handle(Message{"Event": "CoreShowChannelsComplete", "ActionID": "stale", "ListItems": "0"}); len(out) != 0 {
		t.Fatal(out)
	}
	if len(tracker.calls) != 1 {
		t.Fatal("stale snapshot removed call")
	}
	tracker.Handle(Message{"Event": "CoreShowChannelsComplete", "ActionID": "new", "ListItems": "1"})
	if len(tracker.calls) != 1 {
		t.Fatal("incomplete snapshot removed call")
	}
	tracker.Handle(Message{"Event": "ChannelSnapshotStarted", "ActionID": "good"})
	out := tracker.Handle(Message{"Event": "CoreShowChannelsComplete", "ActionID": "good", "ListItems": "0"})
	if len(out) != 1 || out[0].Type != "call.ended" || out[0].TenantID != "acme" {
		t.Fatalf("missing reconciled end: %+v", out)
	}
	if out = tracker.Handle(Message{"Event": "Hangup", "Linkedid": "old", "Channel": "PJSIP/101@acme.kallo.local-1"}); len(out) != 0 {
		t.Fatal("duplicate end")
	}
}

func TestSnapshotRestoresCallAndPreservesLiveChanges(t *testing.T) {
	tracker := NewCallTracker()
	tracker.Handle(Message{"Event": "ChannelSnapshotStarted", "ActionID": "sync"})
	out := tracker.Handle(Message{"Event": "CoreShowChannel", "ActionID": "sync", "Linkedid": "existing", "Channel": "PJSIP/101@acme.kallo.local-1", "ChannelStateDesc": "Up", "Duration": "00:01:30", "CallerIDNum": "101", "Exten": "102"})
	if len(out) != 2 || out[0].Type != "call.ringing" || out[1].Type != "call.answered" {
		t.Fatalf("restore events: %+v", out)
	}
	tracker.Handle(Message{"Event": "Newchannel", "Linkedid": "new", "Channel": "PJSIP/102@acme.kallo.local-2"})
	if out = tracker.Handle(Message{"Event": "CoreShowChannelsComplete", "ActionID": "sync", "ListItems": "1"}); len(out) != 0 || len(tracker.calls) != 2 {
		t.Fatal("lost live call", out)
	}
}

func TestSnapshotDoesNotResurrectHangupDuringSync(t *testing.T) {
	tracker := NewCallTracker()
	msg := Message{"Event": "Newchannel", "Linkedid": "call", "Channel": "PJSIP/101-1"}
	tracker.Handle(msg)
	tracker.Handle(Message{"Event": "ChannelSnapshotStarted", "ActionID": "sync"})
	msg["Event"] = "Hangup"
	tracker.Handle(msg)
	msg["Event"], msg["ActionID"] = "CoreShowChannel", "sync"
	tracker.Handle(msg)
	out := tracker.Handle(Message{"Event": "CoreShowChannelsComplete", "ActionID": "sync", "ListItems": "1"})
	if len(tracker.calls) != 0 || len(out) != 1 {
		t.Fatal("hangup resurrected", out)
	}
}

func TestEndpointSnapshotTenantAndState(t *testing.T) {
	msg := Message{"Event": "EndpointList", "ObjectName": "101@acme.kallo.local", "DeviceState": "Not in use"}
	state, ok := ParseAgentPresence(msg)
	if !ok || state.Extension != "101" || state.Status != "available" || PresenceTenant(msg) != "acme" {
		t.Fatal(state, ok)
	}
}
