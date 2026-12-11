package ami

import (
	"context"
	"fmt"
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

// Originate khởi tạo cuộc gọi Click-to-call: gọi máy agent trước rồi nối tới số đích.
func (c *Controller) Originate(ctx context.Context, agentExt, targetNumber, dialContext string) error {
	if dialContext == "" {
		dialContext = "from-internal"
	}
	resp, err := c.sender.SendAction(ctx, map[string]string{
		"Action":   "Originate",
		"Channel":  "PJSIP/" + agentExt,
		"Exten":    targetNumber,
		"Context":  dialContext,
		"Priority": "1",
		"CallerID": fmt.Sprintf("ClickToCall <%s>", agentExt),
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
