// Package report tổng hợp nhiều phân tích thành số liệu cho quản lý. Mỗi con số đếm từ đúng danh sách mà bộ lọc
// trả về, nên bấm vào một con số luôn ra đúng từng ấy cuộc gọi.
package report

import (
	"math"
	"sort"
	"time"

	"github.com/phucnad9121/kallo/backend/internal/ai/model"
	"github.com/phucnad9121/kallo/backend/internal/ai/store"
)

type Count struct {
	Key   string `json:"key"`
	Label string `json:"label"`
	Count int    `json:"count"` // số cuộc gọi, không phải số lần nhắc
}

type CriterionCount struct {
	Key          string `json:"key"`
	Label        string `json:"label"`
	Pass         int    `json:"pass"`
	Fail         int    `json:"fail"`
	Insufficient int    `json:"insufficient_data"`
}

type AgentRow struct {
	AgentID  string   `json:"agent_id"`
	Total    int      `json:"total"`
	Negative int      `json:"negative"`
	Alerts   int      `json:"alerts"` // số cuộc có ít nhất một cảnh báo
	Score    *float64 `json:"score"`  // trung bình, null khi chưa cuộc nào đủ dữ liệu
}

type Day struct {
	Date     string `json:"date"` // theo múi giờ của người xem
	Total    int    `json:"total"`
	Negative int    `json:"negative"`
	Alerts   int    `json:"alerts"`
}

type Report struct {
	Total         int              `json:"total"` // mọi trạng thái
	Done          int              `json:"done"`
	Failed        int              `json:"failed"`
	Running       int              `json:"running"`
	NeedsReview   int              `json:"needs_review"` // số cuộc còn giá trị chờ xác nhận
	WithAlerts    int              `json:"with_alerts"`
	Score         *float64         `json:"score"`
	Scored        int              `json:"scored"`
	Sentiment     map[string]int   `json:"sentiment"`
	Topics        []Count          `json:"topics"`
	Alerts        []Count          `json:"alerts"`
	Criteria      []CriterionCount `json:"criteria"`
	Agents        []AgentRow       `json:"agents"`
	Days          []Day            `json:"days"`
	Truncated     bool             `json:"truncated"` // khoảng thời gian có nhiều cuộc hơn giới hạn, số liệu chỉ tính phần mới nhất
	MaxConsidered int              `json:"max_considered"`
}

// Build tổng hợp danh sách do store.List trả về; zone dùng để chia ngày.
func Build(all []model.Analysis, zone *time.Location) Report {
	r := Report{Sentiment: map[string]int{}, Topics: []Count{}, Alerts: []Count{}, Criteria: []CriterionCount{}, Agents: []AgentRow{}, Days: []Day{},
		Total: len(all), Truncated: len(all) >= store.MaxListed, MaxConsidered: store.MaxListed}
	topics, alerts := map[string]*Count{}, map[string]*Count{}
	criteria, agents, days := map[string]*CriterionCount{}, map[string]*AgentRow{}, map[string]*Day{}
	scores := map[string][]float64{}
	var every []float64
	for _, a := range all {
		switch a.Status {
		case model.StatusDone:
			r.Done++
		case model.StatusFailed:
			r.Failed++
		default:
			r.Running++
		}
		if a.Status != model.StatusDone || a.Findings == nil {
			continue
		}
		f := a.Findings
		day := entry(days, a.OccurredAt.In(zone).Format("2006-01-02"), func(k string) *Day { return &Day{Date: k} })
		agent := entry(agents, a.AgentID, func(k string) *AgentRow { return &AgentRow{AgentID: k} })
		day.Total++
		agent.Total++
		if f.Sentiment != "" {
			r.Sentiment[f.Sentiment]++
		}
		if f.Sentiment == "negative" {
			day.Negative++
			agent.Negative++
		}
		if store.PendingReview(a) > 0 {
			r.NeedsReview++
		}
		if len(f.Alerts) > 0 {
			r.WithAlerts++
			day.Alerts++
			agent.Alerts++
		}
		seen := map[string]bool{}
		for _, t := range f.Topics {
			if !seen[t] {
				seen[t] = true
				entry(topics, t, func(k string) *Count { return &Count{Key: k, Label: k} }).Count++
			}
		}
		seen = map[string]bool{}
		for _, x := range f.Alerts {
			if !seen[x.Type] {
				seen[x.Type] = true
				entry(alerts, x.Type, func(k string) *Count { return &Count{Key: k, Label: x.Label} }).Count++
			}
		}
		for _, x := range f.Scorecard {
			c := entry(criteria, x.Key, func(k string) *CriterionCount { return &CriterionCount{Key: k, Label: x.Label} })
			switch x.Result {
			case model.Pass:
				c.Pass++
			case model.Fail:
				c.Fail++
			default:
				c.Insufficient++
			}
		}
		if f.Score != nil {
			every = append(every, *f.Score)
			scores[a.AgentID] = append(scores[a.AgentID], *f.Score)
		}
	}
	r.Score, r.Scored = mean(every), len(every)
	r.Topics, r.Alerts = counts(topics), counts(alerts)
	for _, c := range criteria {
		r.Criteria = append(r.Criteria, *c)
	}
	sort.Slice(r.Criteria, func(i, j int) bool {
		a, b := r.Criteria[i], r.Criteria[j]
		return a.Fail > b.Fail || a.Fail == b.Fail && a.Key < b.Key
	})
	for id, a := range agents {
		a.Score = mean(scores[id])
		r.Agents = append(r.Agents, *a)
	}
	sort.Slice(r.Agents, func(i, j int) bool {
		a, b := r.Agents[i], r.Agents[j]
		return a.Total > b.Total || a.Total == b.Total && a.AgentID < b.AgentID
	})
	for _, d := range days {
		r.Days = append(r.Days, *d)
	}
	sort.Slice(r.Days, func(i, j int) bool { return r.Days[i].Date < r.Days[j].Date })
	return r
}

func entry[T any](m map[string]*T, key string, create func(string) *T) *T {
	if v, ok := m[key]; ok {
		return v
	}
	v := create(key)
	m[key] = v
	return v
}

func counts(m map[string]*Count) []Count {
	out := make([]Count, 0, len(m))
	for _, c := range m {
		out = append(out, *c)
	}
	sort.Slice(out, func(i, j int) bool {
		return out[i].Count > out[j].Count || out[i].Count == out[j].Count && out[i].Key < out[j].Key
	})
	return out
}

func mean(v []float64) *float64 {
	if len(v) == 0 {
		return nil
	}
	sum := 0.0
	for _, x := range v {
		sum += x
	}
	m := math.Round(sum/float64(len(v))*10) / 10
	return &m
}
