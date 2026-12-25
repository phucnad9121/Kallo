package campaign

import (
	"context"
	"log/slog"
	"strconv"
	"sync"
	"time"

	"github.com/phucnad9121/kallo/backend/internal/contracts"
)

const (
	missedCooldown = 60 * time.Second // nhân viên không nhấc máy: chờ trước khi đổ chuông lại
	errorCooldown  = 30 * time.Second // tổng đài từ chối lệnh gọi
	idleGrace      = 20 * time.Second // máy nhánh rảnh lâu hơn mức này mà cuộc gọi chưa đóng: coi như mất sự kiện
	resultTTL      = 10 * time.Minute
)

// Originator đổ chuông nhân viên, nhấc máy rồi mới chạy dialplan gọi khách.
type Originator interface {
	CampaignOriginate(ctx context.Context, tenantID, agent, phone, linkedID, label string) error
}

// Dialer chọn nhân viên rảnh và khách kế tiếp của các chiến dịch đang chạy.
type Dialer struct {
	Store   Store
	Orig    Originator
	State   func(ctx context.Context, tenantID, ext string) string // available | busy | offline ...
	Blocked func(tenantID, phone string) bool
	Logger  *slog.Logger
	Now     func() time.Time

	mu        sync.Mutex
	coolUntil map[string]time.Time // tenant/máy nhánh -> chưa đổ chuông lại trước thời điểm này
	idleSince map[string]time.Time // linkedID -> lúc bắt đầu thấy máy nhánh rảnh dù cuộc gọi chưa đóng
	results   map[string]result    // linkedID -> kết quả thật của chân khách, dùng sửa CDR
}

type result struct {
	agent, phone, disposition string
	billsec                   int
	missed                    bool // nhân viên không nhấc máy, khách chưa được gọi
	at                        time.Time
}

func (d *Dialer) now() time.Time {
	if d.Now != nil {
		return d.Now()
	}
	return time.Now().UTC()
}

func (d *Dialer) warn(msg string, err error, args ...any) {
	if err != nil && d.Logger != nil {
		d.Logger.Warn(msg, append(args, "error", err)...)
	}
}

func (d *Dialer) cool(tenantID, ext string, dur time.Duration) {
	d.mu.Lock()
	defer d.mu.Unlock()
	if d.coolUntil == nil {
		d.coolUntil = map[string]time.Time{}
	}
	d.coolUntil[tenantID+"/"+ext] = d.now().Add(dur)
}

func (d *Dialer) cooling(tenantID, ext string) bool {
	d.mu.Lock()
	defer d.mu.Unlock()
	return d.now().Before(d.coolUntil[tenantID+"/"+ext])
}

// Tick chạy một vòng: dọn cuộc gọi mất sự kiện rồi giao khách cho nhân viên rảnh.
func (d *Dialer) Tick(ctx context.Context) {
	flying, err := d.Store.InFlight()
	if err != nil {
		d.warn("campaign: load in-flight failed", err)
		return
	}
	busy := map[string]bool{}
	for _, c := range flying {
		busy[c.TenantID+"/"+c.Agent] = true
		d.reap(ctx, c)
	}
	d.prune(flying)

	running, err := d.Store.RunningCampaigns()
	if err != nil {
		d.warn("campaign: load running failed", err)
		return
	}
	for _, camp := range running {
		st, err := d.Store.Stats(camp.ID)
		if err != nil {
			d.warn("campaign: stats failed", err, "campaign", camp.ID)
			continue
		}
		if st.Total > 0 && st.Open() == 0 {
			d.warn("campaign: complete failed", d.Store.SetStatus(camp.TenantID, camp.ID, Completed), "campaign", camp.ID)
			continue
		}
		if !camp.InHours(d.now()) {
			continue
		}
		for _, ext := range camp.Agents {
			key := camp.TenantID + "/" + ext
			if ctx.Err() != nil {
				return
			}
			if busy[key] || d.cooling(camp.TenantID, ext) || d.State(ctx, camp.TenantID, ext) != "available" {
				continue
			}
			if d.dialNext(ctx, camp, ext) {
				busy[key] = true
			}
		}
	}
}

// dialNext lấy khách kế tiếp (bỏ qua số bị chặn) và đổ chuông nhân viên.
func (d *Dialer) dialNext(ctx context.Context, camp Campaign, ext string) bool {
	for i := 0; i < 50; i++ { // giới hạn để một danh sách toàn số bị chặn không giữ vòng lặp
		linked := NewID("kc-")
		c, err := d.Store.Claim(camp.ID, ext, linked, d.now())
		if err != nil {
			if err != ErrNotFound {
				d.warn("campaign: claim failed", err, "campaign", camp.ID)
			}
			return false
		}
		dnc, err := d.Store.DoNotCall(camp.TenantID, c.Phone)
		if err != nil {
			d.warn("campaign: do-not-call check failed", err, "contact", c.ID)
			d.release(c, "CHECK_ERROR", errorCooldown)
			return false
		}
		if dnc || (d.Blocked != nil && d.Blocked(camp.TenantID, c.Phone)) {
			c.Status, c.LinkedID, c.LastResult = Blocked, "", "BLACKLIST"
			_, err := d.Store.UpdateContact(c, Ringing)
			d.warn("campaign: block contact failed", err, "contact", c.ID)
			continue
		}
		if err := d.Orig.CampaignOriginate(ctx, camp.TenantID, ext, c.Phone, linked, camp.Name); err != nil {
			d.warn("campaign: originate failed", err, "campaign", camp.ID, "agent", ext)
			d.release(c, "ORIGINATE_ERROR", errorCooldown)
			return false
		}
		return true
	}
	return false
}

// release trả khách về hàng chờ mà không tính lần gọi: khách chưa hề bị đổ chuông.
func (d *Dialer) release(c Contact, reason string, cooldown time.Duration) {
	d.cool(c.TenantID, c.Agent, cooldown)
	c.Status, c.LinkedID, c.LastResult = Pending, "", reason
	if c.PreferAgent != "" {
		c.Status = Callback
	}
	_, err := d.Store.UpdateContact(c, Ringing)
	d.warn("campaign: release contact failed", err, "contact", c.ID)
}

// OnAgentAnswered: nhân viên đã nhấc máy, dialplan bắt đầu quay số khách.
func (d *Dialer) OnAgentAnswered(linkedID string) {
	c, err := d.Store.ContactByLinkedID(linkedID)
	if err != nil || c.Status != Ringing {
		return
	}
	at := d.now()
	c.Status, c.LastDialAt, c.Billsec = Dialing, &at, 0
	c.Attempts++
	c.Dials++
	_, err = d.Store.UpdateContact(c, Ringing)
	d.warn("campaign: mark dialing failed", err, "contact", c.ID)
}

// OnCustomerResult nhận DIALSTATUS và số giây đàm thoại từ hangup handler của dialplan.
func (d *Dialer) OnCustomerResult(linkedID, dialStatus, answeredTime string) {
	c, err := d.Store.ContactByLinkedID(linkedID)
	if err != nil || c.Status != Dialing {
		return
	}
	sec, _ := strconv.Atoi(answeredTime)
	d.finish(c, disposition(dialStatus), sec)
}

func disposition(dialStatus string) string {
	switch dialStatus {
	case "ANSWER":
		return "ANSWERED"
	case "BUSY":
		return "BUSY"
	case "NOANSWER", "CANCEL":
		return "NO_ANSWER"
	}
	return "FAILED" // CHANUNAVAIL, CONGESTION hoặc chưa quay được số
}

func (d *Dialer) finish(c Contact, disp string, billsec int) {
	camp, err := d.Store.GetCampaign(c.TenantID, c.CampaignID)
	if err != nil {
		d.warn("campaign: load for finish failed", err, "campaign", c.CampaignID)
		return
	}
	now := d.now()
	c.LastResult, c.Billsec = disp, billsec
	switch {
	case disp == "ANSWERED":
		c.Status, c.ConnectedAt, c.PreferAgent = Answered, &now, ""
	case c.Attempts >= camp.MaxAttempts:
		c.Status = Unreachable
	default:
		c.Status, c.NextAt = Pending, now.Add(time.Duration(camp.RetryMinutes)*time.Minute)
	}
	ok, err := d.Store.UpdateContact(c, Dialing)
	d.warn("campaign: finish contact failed", err, "contact", c.ID)
	if ok {
		d.cool(c.TenantID, c.Agent, time.Duration(camp.WrapUp)*time.Second)
		d.remember(c.LinkedID, result{agent: c.Agent, phone: c.Phone, disposition: disp, billsec: billsec, at: now})
	}
}

func (d *Dialer) remember(linkedID string, r result) {
	d.mu.Lock()
	defer d.mu.Unlock()
	if d.results == nil {
		d.results = map[string]result{}
	}
	d.results[linkedID] = r
}

// OnCallEnded sửa CDR theo kết quả thật của chân khách. Trả false nếu không nên lưu CDR: nhân viên
// không nhấc máy nên khách chưa được gọi.
func (d *Dialer) OnCallEnded(ended *contracts.CallEnded) bool {
	if c, err := d.Store.ContactByLinkedID(ended.LinkedId); err == nil && c.Status == Ringing {
		d.release(c, "AGENT_NO_ANSWER", missedCooldown)
		return false
	}
	d.mu.Lock()
	r, ok := d.results[ended.LinkedId]
	delete(d.results, ended.LinkedId)
	d.mu.Unlock()
	if !ok {
		return true
	}
	if r.missed {
		return false
	}
	ended.Direction, ended.Caller, ended.Callee, ended.AgentExt = "outbound", r.agent, r.phone, r.agent
	ended.Disposition, ended.Billsec = r.disposition, r.billsec
	return true
}

// reap đóng cuộc gọi bị mất sự kiện (AMI đứt, backend khởi động lại) khi máy nhánh đã rảnh đủ lâu.
func (d *Dialer) reap(ctx context.Context, c Contact) {
	now := d.now()
	state := d.State(ctx, c.TenantID, c.Agent)
	idle := state != "busy" && state != "ringing"
	d.mu.Lock()
	if d.idleSince == nil {
		d.idleSince = map[string]time.Time{}
	}
	since, seen := d.idleSince[c.LinkedID]
	if !idle {
		delete(d.idleSince, c.LinkedID)
	} else if !seen {
		d.idleSince[c.LinkedID] = now
	}
	d.mu.Unlock()
	if !idle || !seen || now.Sub(since) < idleGrace {
		return
	}
	if c.Status == Ringing {
		d.remember(c.LinkedID, result{missed: true, at: now})
		d.release(c, "AGENT_NO_ANSWER", missedCooldown)
		return
	}
	// Không biết khách đã nghe máy hay chưa: không tự gọi lại, để nhân viên xem CDR và hẹn nếu cần.
	c.Status, c.LastResult, c.PreferAgent = Answered, "UNKNOWN", ""
	_, err := d.Store.UpdateContact(c, Dialing)
	d.warn("campaign: close lost call failed", err, "contact", c.ID)
}

func (d *Dialer) prune(flying []Contact) {
	live := map[string]bool{}
	for _, c := range flying {
		live[c.LinkedID] = true
	}
	d.mu.Lock()
	defer d.mu.Unlock()
	for id := range d.idleSince {
		if !live[id] {
			delete(d.idleSince, id)
		}
	}
	for id, r := range d.results {
		if d.now().Sub(r.at) > resultTTL {
			delete(d.results, id)
		}
	}
}
