package ami

import "testing"

func TestParseAgentPresence(t *testing.T) {
	tests := []struct {
		name       string
		msg        Message
		wantOK     bool
		wantExt    string
		wantStatus string
	}{
		{
			name:       "device available",
			msg:        Message{"Event": "DeviceStateChange", "Device": "PJSIP/101", "State": "NOT_INUSE"},
			wantOK:     true,
			wantExt:    "101",
			wantStatus: "available",
		},
		{
			name:       "device ringing",
			msg:        Message{"Event": "DeviceStateChange", "Device": "PJSIP/101", "State": "RINGING"},
			wantOK:     true,
			wantExt:    "101",
			wantStatus: "ringing",
		},
		{
			name:       "device busy",
			msg:        Message{"Event": "DeviceStateChange", "Device": "PJSIP/102", "State": "INUSE"},
			wantOK:     true,
			wantExt:    "102",
			wantStatus: "busy",
		},
		{
			name:       "device unavailable -> offline",
			msg:        Message{"Event": "DeviceStateChange", "Device": "PJSIP/102", "State": "UNAVAILABLE"},
			wantOK:     true,
			wantExt:    "102",
			wantStatus: "offline",
		},
		{
			name:       "extension status idle",
			msg:        Message{"Event": "ExtensionStatus", "Exten": "101", "StatusText": "Idle"},
			wantOK:     true,
			wantExt:    "101",
			wantStatus: "available",
		},
		{
			name:   "ignore unrelated event",
			msg:    Message{"Event": "Hangup", "Channel": "PJSIP/101-1"},
			wantOK: false,
		},
	}

	for _, tc := range tests {
		t.Run(tc.name, func(t *testing.T) {
			got, ok := ParseAgentPresence(tc.msg)
			if ok != tc.wantOK {
				t.Fatalf("ok = %v, want %v", ok, tc.wantOK)
			}
			if !ok {
				return
			}
			if got.Extension != tc.wantExt || got.Status != tc.wantStatus {
				t.Errorf("got %+v, want ext=%s status=%s", got, tc.wantExt, tc.wantStatus)
			}
		})
	}
}
