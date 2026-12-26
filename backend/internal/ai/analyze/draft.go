// Package analyze gửi bản chữ đã che cho LLM và nhận về bản nháp có trích dẫn. Bản nháp CHƯA đáng tin:
// package verify mới quyết định giữ hay bỏ từng ý.
package analyze

import (
	"sort"

	"github.com/phucnad9121/kallo/backend/internal/ai/profile"
)

// Cite là một trích dẫn: mã câu và nguyên văn đoạn trích.
type Cite struct {
	ID    string `json:"id"`
	Quote string `json:"quote"`
}

type DraftStatement struct {
	Text     string `json:"text"`
	Evidence []Cite `json:"evidence"`
}

type DraftAction struct {
	Text     string `json:"text"`
	Owner    string `json:"owner"`
	Due      string `json:"due"`
	Evidence []Cite `json:"evidence"`
}

// DraftValue là tiền (đồng), ngày giờ (ISO 8601) hoặc tên người.
type DraftValue struct {
	Value    string `json:"value"`
	Evidence []Cite `json:"evidence"`
}

type DraftItem struct {
	Key      string `json:"key"`
	Value    string `json:"value"`  // trường dữ liệu
	Result   string `json:"result"` // tiêu chí
	Reason   string `json:"reason"`
	Evidence []Cite `json:"evidence"`
}

type Draft struct {
	Summary        []DraftStatement `json:"summary"`
	CustomerIntent string           `json:"customer_intent"`
	Sentiment      string           `json:"sentiment"`
	Topics         []string         `json:"topics"`
	ActionItems    []DraftAction    `json:"action_items"`
	Money          []DraftValue     `json:"money"`
	Datetimes      []DraftValue     `json:"datetimes"`
	Names          []DraftValue     `json:"names"`
	Fields         []DraftItem      `json:"fields"`
	Scorecard      []DraftItem      `json:"scorecard"`
	Alerts         []DraftItem      `json:"alerts"`
}

func object(props map[string]any) map[string]any {
	req := make([]string, 0, len(props))
	for k := range props {
		req = append(req, k)
	}
	sort.Strings(req) // thứ tự cố định để cùng đầu vào cho cùng lời nhắc
	return map[string]any{"type": "object", "properties": props, "required": req, "additionalProperties": false}
}

func list(item any) map[string]any { return map[string]any{"type": "array", "items": item} }

func enum(values ...string) map[string]any { return map[string]any{"type": "string", "enum": values} }

func keys(items []profile.Item) []string {
	out := make([]string, len(items))
	for i, it := range items {
		out[i] = it.Key
	}
	return out
}

// schemaFor dựng JSON Schema chặt theo hồ sơ: khóa trường, tiêu chí, cảnh báo chỉ nhận giá trị có trong hồ sơ.
func schemaFor(p profile.Profile, scorable bool) map[string]any {
	str := map[string]any{"type": "string"}
	evidence := list(object(map[string]any{"id": str, "quote": str}))
	value := list(object(map[string]any{"value": str, "evidence": evidence}))
	props := map[string]any{
		"summary":         list(object(map[string]any{"text": str, "evidence": evidence})),
		"customer_intent": str,
		"sentiment":       enum("positive", "neutral", "negative"),
		"topics":          list(str),
		"action_items":    list(object(map[string]any{"text": str, "owner": enum("agent", "customer"), "due": str, "evidence": evidence})),
		"money":           value,
		"datetimes":       value,
		"names":           value,
	}
	if len(p.Fields) > 0 {
		props["fields"] = list(object(map[string]any{"key": enum(keys(p.Fields)...), "value": str, "evidence": evidence}))
	}
	if scorable && len(p.Criteria) > 0 {
		props["scorecard"] = list(object(map[string]any{
			"key": enum(keys(p.Criteria)...), "result": enum("pass", "fail", "insufficient_data"), "reason": str, "evidence": evidence,
		}))
	}
	if len(p.Alerts) > 0 {
		props["alerts"] = list(object(map[string]any{"key": enum(keys(p.Alerts)...), "reason": str, "evidence": evidence}))
	}
	return object(props)
}
