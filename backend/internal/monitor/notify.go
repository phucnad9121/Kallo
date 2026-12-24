package monitor

import (
	"bytes"
	"context"
	"encoding/json"
	"fmt"
	"net/http"
	"net/url"
	"time"
)

// Message dựng nội dung cảnh báo dễ đọc, kèm tên môi trường (ví dụ "staging").
func Message(env string, a Alert) string {
	tag := "KHÔI PHỤC"
	if a.State == "down" {
		tag = "MẤT KẾT NỐI"
	}
	msg := fmt.Sprintf("[Kallo %s] %s: %s lúc %s", env, tag, a.Check, a.At.Format(time.RFC3339))
	if a.Error != "" {
		msg += " (" + a.Error + ")"
	}
	return msg
}

// WebhookNotifier POST JSON tới một URL. Trường "text" hợp với Slack/Google Chat/Mattermost,
// "content" hợp với Discord; các trường còn lại cho hệ thống tự xử lý.
type WebhookNotifier struct {
	URL    string
	Env    string
	Client *http.Client
}

func (w WebhookNotifier) Notify(ctx context.Context, a Alert) error {
	text := Message(w.Env, a)
	body, _ := json.Marshal(map[string]any{
		"text": text, "content": text, "env": w.Env,
		"check": a.Check, "state": a.State, "error": a.Error, "at": a.At,
	})
	return post(ctx, w.Client, w.URL, "application/json", body)
}

// TelegramNotifier gửi tin qua Bot API sendMessage.
type TelegramNotifier struct {
	Token  string
	ChatID string
	Env    string
	Client *http.Client
	APIURL string // để trống dùng https://api.telegram.org (đổi khi test)
}

func (t TelegramNotifier) Notify(ctx context.Context, a Alert) error {
	base := t.APIURL
	if base == "" {
		base = "https://api.telegram.org"
	}
	form := url.Values{"chat_id": {t.ChatID}, "text": {Message(t.Env, a)}}
	return post(ctx, t.Client, base+"/bot"+t.Token+"/sendMessage",
		"application/x-www-form-urlencoded", []byte(form.Encode()))
}

func post(ctx context.Context, c *http.Client, target, ctype string, body []byte) error {
	if c == nil {
		c = http.DefaultClient
	}
	req, err := http.NewRequestWithContext(ctx, http.MethodPost, target, bytes.NewReader(body))
	if err != nil {
		return err
	}
	req.Header.Set("Content-Type", ctype)
	resp, err := c.Do(req)
	if err != nil {
		// Không đưa URL (có thể chứa token) vào lỗi trả về log.
		if ue, ok := err.(*url.Error); ok {
			return ue.Err
		}
		return err
	}
	defer resp.Body.Close()
	if resp.StatusCode >= 300 {
		return fmt.Errorf("notify http %d", resp.StatusCode)
	}
	return nil
}
