package provisioning

import (
	"context"
	"fmt"
	"strings"

	"github.com/phucnad9121/kallo/backend/internal/domain"
	"github.com/phucnad9121/kallo/backend/internal/tenancy"
)

// StaticQueues đã khai báo sẵn trong queues.conf cho tenant mặc định (không sinh lại).
var StaticQueues = map[string]bool{"sales": true, "support": true}

// QueueReloader nạp lại app_queue sau khi sinh file queue.
type QueueReloader interface {
	ReloadQueues(ctx context.Context) error
}

// QueueProvisioner sinh pjsip_generated/queues.conf (được queues.conf #tryinclude) cho
// mọi queue không có sẵn: queue của tenant khác mang tên "<tenant>-<tên>".
type QueueProvisioner struct {
	OutPath  string
	Reloader QueueReloader
}

func RenderQueues(qs []domain.Queue) string {
	var b strings.Builder
	b.WriteString("; FILE TỰ SINH bởi Kallo Core API. KHÔNG sửa tay.\n")
	for _, q := range qs {
		if q.TenantID == tenancy.Default && StaticQueues[q.Name] {
			continue
		}
		fmt.Fprintf(&b, "\n[%s](queue-template)\n", tenancy.QueueName(q.TenantID, q.Name))
		if q.Strategy != "" {
			fmt.Fprintf(&b, "strategy=%s\n", q.Strategy)
		}
	}
	return b.String()
}

func (p *QueueProvisioner) Sync(ctx context.Context, qs []domain.Queue) error {
	if p.OutPath != "" {
		if err := writeAtomic(p.OutPath, RenderQueues(qs)); err != nil {
			return err
		}
	}
	if p.Reloader != nil {
		return p.Reloader.ReloadQueues(ctx)
	}
	return nil
}
