package provisioning

import (
	"context"
	"fmt"
	"os"
	"path/filepath"
	"strings"

	"github.com/phucnad9121/kallo/backend/internal/domain"
)

// Reloader nạp lại cấu hình PJSIP trên Asterisk (được ami.Controller hiện thực).
type Reloader interface {
	ReloadPJSIP(ctx context.Context) error
}

// PJSIPProvisioner sinh file pjsip_generated.conf từ danh sách extension và yêu cầu Asterisk nạp lại.
type PJSIPProvisioner struct {
	OutPath  string
	Reloader Reloader
}

func (p *PJSIPProvisioner) Sync(ctx context.Context, exts []domain.Extension) error {
	var b strings.Builder
	b.WriteString("; FILE TỰ SINH bởi Kallo Core API. KHÔNG sửa tay.\n")
	for _, e := range exts {
		if !e.Active {
			continue
		}
		fmt.Fprintf(&b, "\n[%s](webrtc-endpoint-template)\ntype=endpoint\naors=%s\nauth=%s\ncallerid=\"%s\" <%s>\n",
			e.Number, e.Number, e.Number, e.DisplayName, e.Number)
		fmt.Fprintf(&b, "\n[%s]\ntype=aor\nmax_contacts=5\nremove_existing=yes\n", e.Number)
		fmt.Fprintf(&b, "\n[%s]\ntype=auth\nauth_type=digest\nusername=%s\npassword=%s\n", e.Number, e.Number, e.Password)
	}
	if p.OutPath != "" {
		if err := os.MkdirAll(filepath.Dir(p.OutPath), 0o755); err != nil {
			return err
		}
		tmp := p.OutPath + ".tmp"
		if err := os.WriteFile(tmp, []byte(b.String()), 0o600); err != nil {
			return err
		}
		if err := os.Rename(tmp, p.OutPath); err != nil {
			return err
		}
	}
	if p.Reloader != nil {
		return p.Reloader.ReloadPJSIP(ctx)
	}
	return nil
}
