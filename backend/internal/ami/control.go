package ami

import (
	"context"
	"fmt"
	"strings"

	"github.com/phucnad9121/kallo/backend/internal/tenancy"
)

// ActionSender là giao diện gửi lệnh AMI (được Client hiện thực).
type ActionSender interface {
	SendAction(ctx context.Context, fields map[string]string) (Message, error)
}

// Controller bọc các lệnh điều khiển Asterisk qua AMI.
type Controller struct {
	sender ActionSender
}

func NewController(sender ActionSender) *Controller {
	return &Controller{sender: sender}
}

func (c *Controller) Ping(ctx context.Context) error {
	response, err := c.sender.SendAction(ctx, map[string]string{"Action": "Ping"})
	if err != nil {
		return err
	}
	if response["Response"] != "Success" || response["Ping"] != "Pong" {
		return fmt.Errorf("ami ping failed")
	}
	return nil
}

// Originate khởi tạo cuộc gọi Click-to-call: gọi máy agent trước rồi nối tới số đích.
// agentExt là tên endpoint ("101@acme.kallo.local"); kênh nhận biến TENANT để dialplan định tuyến đúng tenant.
func (c *Controller) Originate(ctx context.Context, agentExt, targetNumber, dialContext string) error {
	tenantID, num := tenancy.ParseEndpoint(agentExt)
	if dialContext == "" {
		dialContext = "from-internal"
	}
	resp, err := c.sender.SendAction(ctx, map[string]string{
		"Action":   "Originate",
		"Channel":  "PJSIP/" + agentExt,
		"Exten":    targetNumber,
		"Context":  dialContext,
		"Priority": "1",
		"Variable": "TENANT=" + tenantID,
		"CallerID": fmt.Sprintf("ClickToCall <%s>", num),
		"Async":    "true",
	})
	if err != nil {
		return err
	}
	if resp["Response"] != "Success" {
		return fmt.Errorf("originate failed: %s", resp["Message"])
	}
	return nil
}

// CampaignOriginate gọi máy nhân viên trước; nhấc máy thì dialplan [campaign-dial] mới quay số khách.
// linkedID được đặt làm Uniqueid của kênh nên cũng là Linkedid của cả cuộc gọi. Softphone hiện số khách.
func (c *Controller) CampaignOriginate(ctx context.Context, tenantID, agent, phone, linkedID, label string) error {
	// Tên hiển thị nằm trong header AMI và SIP: bỏ ký tự điều khiển và dấu ngoặc.
	label = strings.Map(func(r rune) rune {
		if r < ' ' || strings.ContainsRune(`"<>\`, r) {
			return -1
		}
		return r
	}, label)
	resp, err := c.sender.SendAction(ctx, map[string]string{
		"Action":    "Originate",
		"Channel":   "PJSIP/" + tenancy.Endpoint(tenantID, agent),
		"ChannelId": linkedID,
		"Context":   "campaign-dial",
		"Exten":     phone,
		"Priority":  "1",
		"Timeout":   "25000", // ms đổ chuông nhân viên
		"Variable":  "TENANT=" + tenantID + ",CAMPAIGN_AGENT=" + agent,
		"CallerID":  fmt.Sprintf("%s <%s>", label, phone),
		"Async":     "true",
	})
	if err != nil {
		return err
	}
	if resp["Response"] != "Success" {
		return fmt.Errorf("campaign originate failed: %s", resp["Message"])
	}
	return nil
}

// Hangup ngắt một kênh đang hoạt động.
func (c *Controller) Hangup(ctx context.Context, channel string) error {
	resp, err := c.sender.SendAction(ctx, map[string]string{
		"Action":  "Hangup",
		"Channel": channel,
	})
	if err != nil {
		return err
	}
	if resp["Response"] != "Success" {
		return fmt.Errorf("hangup failed: %s", resp["Message"])
	}
	return nil
}

// ReloadPJSIP nạp lại cấu hình PJSIP sau khi sinh file máy nhánh mới.
func (c *Controller) ReloadPJSIP(ctx context.Context) error {
	resp, err := c.sender.SendAction(ctx, map[string]string{
		"Action":  "Command",
		"Command": "pjsip reload",
	})
	if err != nil {
		return err
	}
	if resp["Response"] == "Error" {
		return fmt.Errorf("pjsip reload failed: %s", resp["Message"])
	}
	return nil
}

// ReloadQueues nạp lại queues.conf (gồm file queue sinh theo tenant).
func (c *Controller) ReloadQueues(ctx context.Context) error {
	resp, err := c.sender.SendAction(ctx, map[string]string{"Action": "Command", "Command": "queue reload all"})
	if err != nil {
		return err
	}
	if resp["Response"] == "Error" {
		return fmt.Errorf("queue reload failed: %s", resp["Message"])
	}
	return nil
}

// QueuePause tạm dừng hoặc mở lại nhận cuộc gọi trong tất cả hàng đợi cho máy nhánh agent.
func (c *Controller) QueuePause(ctx context.Context, extension string, paused bool, reason string) error {
	pausedStr := "false"
	if paused {
		pausedStr = "true"
	}
	fields := map[string]string{
		"Action":    "QueuePause",
		"Interface": "PJSIP/" + extension,
		"Paused":    pausedStr,
	}
	if reason != "" {
		fields["Reason"] = reason
	}
	resp, err := c.sender.SendAction(ctx, fields)
	if err != nil {
		return err
	}
	if resp["Response"] != "Success" {
		return fmt.Errorf("queue pause failed: %s", resp["Message"])
	}
	return nil
}

// QueueAdd thêm máy nhánh vào hàng đợi động trên Asterisk (triển khai httpapi.QueueSyncer).
func (c *Controller) QueueAdd(ctx context.Context, queueName, extension string) error {
	resp, err := c.sender.SendAction(ctx, map[string]string{
		"Action":    "QueueAdd",
		"Queue":     queueName,
		"Interface": "PJSIP/" + extension,
	})
	if err != nil {
		return err
	}
	if resp["Response"] != "Success" {
		return fmt.Errorf("queue add failed: %s", resp["Message"])
	}
	return nil
}

// QueueRemove xóa máy nhánh khỏi hàng đợi động trên Asterisk (triển khai httpapi.QueueSyncer).
func (c *Controller) QueueRemove(ctx context.Context, queueName, extension string) error {
	resp, err := c.sender.SendAction(ctx, map[string]string{
		"Action":    "QueueRemove",
		"Queue":     queueName,
		"Interface": "PJSIP/" + extension,
	})
	if err != nil {
		return err
	}
	if resp["Response"] != "Success" {
		return fmt.Errorf("queue remove failed: %s", resp["Message"])
	}
	return nil
}

// DBPut ghi cặp key/value vào AstDB (dùng để đồng bộ danh sách chặn số blacklist tức thì).
func (c *Controller) DBPut(ctx context.Context, family, key, val string) error {
	resp, err := c.sender.SendAction(ctx, map[string]string{
		"Action": "DBPut",
		"Family": family,
		"Key":    key,
		"Val":    val,
	})
	if err != nil {
		return err
	}
	if resp["Response"] != "Success" {
		return fmt.Errorf("dbput failed: %s", resp["Message"])
	}
	return nil
}

// DBDel xóa key khỏi AstDB trên Asterisk.
func (c *Controller) DBDel(ctx context.Context, family, key string) error {
	resp, err := c.sender.SendAction(ctx, map[string]string{
		"Action": "DBDel",
		"Family": family,
		"Key":    key,
	})
	if err != nil {
		return err
	}
	// Khóa không tồn tại cũng trả Error "Database entry not found": coi như đã xóa.
	if resp["Response"] == "Error" && !strings.Contains(resp["Message"], "not found") {
		return fmt.Errorf("dbdel failed: %s", resp["Message"])
	}
	return nil
}

// DBDelTree xóa cả một family trong AstDB (ví dụ thu hồi mọi voice-token khi backend khởi động).
func (c *Controller) DBDelTree(ctx context.Context, family string) error {
	resp, err := c.sender.SendAction(ctx, map[string]string{
		"Action": "DBDelTree",
		"Family": family,
	})
	if err != nil {
		return err
	}
	// Family chưa tồn tại cũng trả Error "Database entry not found": coi như đã sạch.
	if resp["Response"] == "Error" && !strings.Contains(resp["Message"], "not found") {
		return fmt.Errorf("dbdeltree failed: %s", resp["Message"])
	}
	return nil
}

// ChanSpy gọi máy nhánh Supervisor và nối vào kênh Agent ở chế độ nghe lén (listen) hoặc nhắc bài (whisper).
func (c *Controller) ChanSpy(ctx context.Context, tenantID, supervisorExt, targetExt, mode string) error {
	prefix := "551"
	if mode == "whisper" {
		prefix = "552"
	}
	resp, err := c.sender.SendAction(ctx, map[string]string{
		"Action":   "Originate",
		"Channel":  "PJSIP/" + tenancy.Endpoint(tenantID, supervisorExt),
		"Context":  "supervisor-spy",
		"Exten":    prefix + targetExt,
		"Priority": "1",
		// Dialplan dựng lại kênh đích PJSIP/<số>@<domain tenant> từ TENANT, nên không nghe lén chéo tenant được.
		"Variable": "TENANT=" + tenantID,
		"CallerID": fmt.Sprintf("ChanSpy-%s <%s>", mode, targetExt),
		"Async":    "true",
	})
	if err != nil {
		return err
	}
	if resp["Response"] != "Success" {
		return fmt.Errorf("chanspy failed: %s", resp["Message"])
	}
	return nil
}
