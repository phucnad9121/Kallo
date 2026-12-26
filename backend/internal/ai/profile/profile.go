// Package profile chứa hồ sơ phân tích: nơi duy nhất mô tả khác biệt giữa các web, để lõi AI không gắn
// với ngành nào.
package profile

import (
	"errors"
	"fmt"
	"regexp"
	"strings"
	"time"
)

// DefaultID là hồ sơ chung có sẵn, dùng khi doanh nghiệp chưa cấu hình gì.
const DefaultID = "default"

// Item là một trường cần lấy, một tiêu chí chấm hoặc một loại cảnh báo.
type Item struct {
	Key         string `json:"key"`
	Label       string `json:"label"`
	Description string `json:"description,omitempty"`
	Speaker     string `json:"speaker,omitempty"` // cảnh báo chỉ tính khi người này nói: agent | customer
}

// Price là một dòng bảng giá để đối chiếu số tiền nhắc trong cuộc gọi.
type Price struct {
	Name   string `json:"name"`
	Amount int64  `json:"amount"` // VND
}

type Profile struct {
	ID         string    `json:"id"`
	Name       string    `json:"name"`
	Version    int       `json:"version"`
	IsDefault  bool      `json:"is_default"`
	Vocabulary []string  `json:"vocabulary"`
	Fields     []Item    `json:"fields"`
	Criteria   []Item    `json:"criteria"`
	Alerts     []Item    `json:"alerts"`
	Prices     []Price   `json:"prices"`
	UpdatedAt  time.Time `json:"updated_at"`
}

// Default trả hồ sơ chung.
func Default() Profile {
	return Profile{
		ID: DefaultID, Name: "Hồ sơ chung", Version: 1, IsDefault: true,
		Vocabulary: []string{}, Fields: []Item{}, Prices: []Price{},
		Criteria: []Item{
			{Key: "greeting", Label: "Chào hỏi và giới thiệu", Description: "Nhân viên chào khách và xưng tên hoặc đơn vị ở đầu cuộc gọi."},
			{Key: "understand_need", Label: "Nắm đúng nhu cầu", Description: "Nhân viên hỏi lại hoặc xác nhận đúng điều khách cần."},
			{Key: "clear_answer", Label: "Trả lời rõ ràng", Description: "Nhân viên trả lời trực tiếp câu hỏi của khách, có thông tin cụ thể."},
			{Key: "courteous", Label: "Thái độ lịch sự", Description: "Lời lẽ tôn trọng khách trong suốt cuộc gọi, kể cả khi khách phàn nàn."},
			{Key: "next_step", Label: "Chốt bước tiếp theo", Description: "Trước khi kết thúc, nhân viên nói rõ việc sẽ làm tiếp theo hoặc xác nhận đã xong."},
		},
		Alerts: []Item{
			{Key: "customer_upset", Label: "Khách bực bội", Description: "Khách tỏ ra khó chịu, phàn nàn hoặc giận.", Speaker: "customer"},
			{Key: "agent_impolite", Label: "Nhân viên thiếu lịch sự", Description: "Nhân viên nói cộc lốc, đổ lỗi hoặc xúc phạm khách.", Speaker: "agent"},
			{Key: "repeat_contact", Label: "Khách phải gọi lại nhiều lần", Description: "Khách nói đã gọi nhiều lần hoặc được hứa mà chưa ai xử lý.", Speaker: "customer"},
			{Key: "churn_risk", Label: "Nguy cơ mất khách", Description: "Khách nói sẽ hủy, đổi nhà cung cấp hoặc so sánh với nơi khác.", Speaker: "customer"},
		},
	}
}

var reKey = regexp.MustCompile(`^[a-z][a-z0-9_-]{0,39}$`)

// Validate chuẩn hóa và kiểm tra hồ sơ do người dùng gửi lên; giới hạn để lời nhắc gửi LLM không phình to.
func (p *Profile) Validate() error {
	p.Name = strings.TrimSpace(p.Name)
	if !reKey.MatchString(p.ID) {
		return errors.New("id must use a-z, 0-9, _ or - and start with a letter")
	}
	if p.Name == "" || len([]rune(p.Name)) > 80 {
		return errors.New("name is required, 80 characters at most")
	}
	if len(p.Vocabulary) > 100 || len(p.Prices) > 200 {
		return errors.New("too many vocabulary words (100) or prices (200)")
	}
	words := []string{}
	for _, w := range p.Vocabulary {
		if w = strings.TrimSpace(w); w != "" && len([]rune(w)) <= 60 {
			words = append(words, w)
		}
	}
	p.Vocabulary = words
	for _, g := range []struct {
		name  string
		items *[]Item
	}{{"fields", &p.Fields}, {"criteria", &p.Criteria}, {"alerts", &p.Alerts}} {
		if *g.items == nil {
			*g.items = []Item{}
		}
		if len(*g.items) > 15 {
			return fmt.Errorf("%s: 15 items at most", g.name)
		}
		seen := map[string]bool{}
		for i := range *g.items {
			it := &(*g.items)[i]
			it.Label, it.Description = strings.TrimSpace(it.Label), strings.TrimSpace(it.Description)
			if !reKey.MatchString(it.Key) || seen[it.Key] {
				return fmt.Errorf("%s: key %q is invalid or repeated", g.name, it.Key)
			}
			seen[it.Key] = true
			if it.Label == "" || len([]rune(it.Label)) > 80 || len([]rune(it.Description)) > 300 {
				return fmt.Errorf("%s.%s: label is required (80 characters), description 300 at most", g.name, it.Key)
			}
			if it.Speaker != "" && it.Speaker != "agent" && it.Speaker != "customer" {
				return fmt.Errorf("%s.%s: speaker must be agent or customer", g.name, it.Key)
			}
		}
	}
	if p.Prices == nil {
		p.Prices = []Price{}
	}
	for _, pr := range p.Prices {
		if strings.TrimSpace(pr.Name) == "" || pr.Amount <= 0 {
			return errors.New("prices: name and a positive amount are required")
		}
	}
	return nil
}
