package provisioning

import (
	"context"
	"crypto/rand"
	"encoding/hex"
	"fmt"
	"os"
	"path/filepath"
	"strings"
	"unicode"

	"github.com/phucnad9121/kallo/backend/internal/domain"
	"github.com/phucnad9121/kallo/backend/internal/tenancy"
)

// Reloader nạp lại cấu hình PJSIP trên Asterisk (được ami.Controller hiện thực).
type Reloader interface {
	ReloadPJSIP(ctx context.Context) error
}

// PJSIPProvisioner sinh file pjsip_generated.conf từ danh sách extension của MỌI tenant
// (một file chung) và yêu cầu Asterisk nạp lại.
type PJSIPProvisioner struct {
	OutPath  string
	Reloader Reloader
}

// callerName bỏ ký tự có thể phá file cấu hình: xuống dòng sẽ chèn được section mới, ";" mở chú thích,
// ngoặc kép và "<>" làm hỏng callerid.
func callerName(name string) string {
	clean := strings.Map(func(r rune) rune {
		if unicode.IsControl(r) || strings.ContainsRune("\";<>\\", r) {
			return ' '
		}
		return r
	}, name)
	return strings.Join(strings.Fields(clean), " ")
}

func (p *PJSIPProvisioner) Sync(ctx context.Context, exts []domain.Extension) error {
	var b strings.Builder
	b.WriteString("; FILE TỰ SINH bởi Kallo Core API. KHÔNG sửa tay.\n")
	for _, e := range exts {
		if !e.Active {
			continue
		}
		// Endpoint/aor "<số>@<tenant>.<suffix>": PJSIP nhận diện theo user@domain nên các tenant
		// trùng số không lẫn nhau. set_var TENANT cho dialplan biết kênh thuộc tenant nào.
		ep := tenancy.Endpoint(e.TenantID, e.Number)
		auth, tok := tenancy.AuthID(e.TenantID, e.Number), tenancy.TokenAuthID(e.TenantID, e.Number)
		// Hai auth: mật khẩu cố định và voice-token (xem httpapi/voice_token.go).
		fmt.Fprintf(&b, "\n[%s](webrtc-endpoint-template)\ntype=endpoint\naors=%s\nauth=%s,%s\ncallerid=\"%s\" <%s>\nset_var=TENANT=%s\n",
			ep, ep, auth, tok, callerName(e.DisplayName), e.Number, e.TenantID)
		fmt.Fprintf(&b, "\n[%s]\ntype=aor\nmax_contacts=5\nremove_existing=yes\n", ep)
		fmt.Fprintf(&b, "\n[%s]\ntype=auth\nauth_type=digest\nusername=%s\npassword=%s\n", auth, e.Number, e.Password)
		// Dự phòng khi AstDB chưa có token: mật khẩu ngẫu nhiên không ai biết (token cũ bị từ chối).
		fmt.Fprintf(&b, "\n[%s]\ntype=auth\nauth_type=digest\nusername=%s\npassword=%s\n", tok, e.Number, randomHex(20))
	}
	if p.OutPath != "" {
		if err := writeAtomic(p.OutPath, b.String()); err != nil {
			return err
		}
	}
	if p.Reloader != nil {
		return p.Reloader.ReloadPJSIP(ctx)
	}
	return nil
}

// writeAtomic ghi file qua file tạm rồi đổi tên để Asterisk không đọc phải file dở dang.
func writeAtomic(path, content string) error {
	if err := os.MkdirAll(filepath.Dir(path), 0o755); err != nil {
		return err
	}
	tmp := path + ".tmp"
	if err := os.WriteFile(tmp, []byte(content), 0o644); err != nil {
		return err
	}
	return os.Rename(tmp, path)
}

func randomHex(n int) string {
	b := make([]byte, n)
	_, _ = rand.Read(b)
	return hex.EncodeToString(b)
}
