package provisioning

import (
	"context"
	"os"
	"path/filepath"
	"strings"
	"testing"

	"github.com/phucnad9121/kallo/backend/internal/domain"
)

func TestSyncWritesVoiceTokenAuth(t *testing.T) {
	out := filepath.Join(t.TempDir(), "extensions.conf")
	p := &PJSIPProvisioner{OutPath: out}
	err := p.Sync(context.Background(), []domain.Extension{
		{TenantID: "acme", Number: "201", DisplayName: "Ext 201", Password: "codinh", Active: true},
		{Number: "202", DisplayName: "Tắt", Password: "x", Active: false},
	})
	if err != nil {
		t.Fatal(err)
	}
	b, _ := os.ReadFile(out)
	conf := string(b)
	for _, want := range []string{"[201@acme.kallo.local](webrtc-endpoint-template)", "aors=201@acme.kallo.local", "auth=acme-201,tok-acme-201", "set_var=TENANT=acme", "[tok-acme-201]\ntype=auth\nauth_type=digest\nusername=201\npassword="} {
		if !strings.Contains(conf, want) {
			t.Fatalf("thiếu %q trong:\n%s", want, conf)
		}
	}
	if strings.Contains(conf, "202") {
		t.Fatalf("máy nhánh tắt không được sinh ra")
	}
	// Mật khẩu dự phòng phải khác mật khẩu cố định và không rỗng.
	i := strings.Index(conf, "[tok-acme-201]")
	if pw := conf[i:]; !strings.Contains(pw, "password=") || strings.Contains(pw, "password=codinh") {
		t.Fatalf("mật khẩu dự phòng sai: %s", pw)
	}
}
