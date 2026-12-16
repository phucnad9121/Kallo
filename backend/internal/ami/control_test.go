package ami

import (
	"context"
	"testing"
)

type fakeSender struct {
	last map[string]string
	resp Message
}

func (f *fakeSender) SendAction(_ context.Context, fields map[string]string) (Message, error) {
	f.last = fields
	return f.resp, nil
}

func TestControllerActions(t *testing.T) {
	ctx := context.Background()
	s := &fakeSender{resp: Message{"Response": "Success"}}
	ctrl := NewController(s)

	if err := ctrl.Originate(ctx, "101", "102", ""); err != nil {
		t.Fatalf("Originate: %v", err)
	}
	if s.last["Action"] != "Originate" || s.last["Channel"] != "PJSIP/101" || s.last["Exten"] != "102" || s.last["Context"] != "from-internal" {
		t.Fatalf("unexpected Originate fields: %+v", s.last)
	}

	if err := ctrl.Hangup(ctx, "PJSIP/101-00000001"); err != nil {
		t.Fatalf("Hangup: %v", err)
	}
	if s.last["Action"] != "Hangup" || s.last["Channel"] != "PJSIP/101-00000001" {
		t.Fatalf("unexpected Hangup fields: %+v", s.last)
	}

	if err := ctrl.ReloadPJSIP(ctx); err != nil {
		t.Fatalf("ReloadPJSIP: %v", err)
	}
	if s.last["Action"] != "Command" || s.last["Command"] != "pjsip reload" {
		t.Fatalf("unexpected ReloadPJSIP fields: %+v", s.last)
	}
}

func TestControllerDBDelTree(t *testing.T) {
	ctx := context.Background()
	s := &fakeSender{resp: Message{"Response": "Success"}}
	ctrl := NewController(s)
	if err := ctrl.DBDelTree(ctx, "kallo/auth"); err != nil || s.last["Action"] != "DBDelTree" || s.last["Family"] != "kallo/auth" {
		t.Fatalf("DBDelTree: %v %+v", err, s.last)
	}
	// Family chưa tồn tại không phải lỗi.
	s.resp = Message{"Response": "Error", "Message": "Database entry not found"}
	if err := ctrl.DBDelTree(ctx, "kallo/auth"); err != nil {
		t.Fatalf("family trống không được báo lỗi: %v", err)
	}
	s.resp = Message{"Response": "Error", "Message": "Permission denied"}
	if err := ctrl.DBDelTree(ctx, "kallo/auth"); err == nil {
		t.Fatalf("lỗi thật phải được trả về")
	}
}
