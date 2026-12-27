package httpapi

import (
	"net/http"
	"sort"
	"strconv"

	"github.com/phucnad9121/kallo/backend/internal/campaign"
	"github.com/phucnad9121/kallo/backend/internal/domain"
)

type SLAStat struct {
	ThresholdSeconds int     `json:"threshold_seconds"`
	TotalCalls       int     `json:"total_calls"`
	AnsweredCalls    int     `json:"answered_calls"`
	AbandonedCalls   int     `json:"abandoned_calls"`
	WithinSLACalls   int     `json:"within_sla_calls"`
	SLAPercent       float64 `json:"sla_percent"`
	AvgWaitSeconds   float64 `json:"avg_wait_seconds"`
	AbandonRate      float64 `json:"abandon_rate"`
}

type DailyStat struct {
	Date        string  `json:"date"`
	TotalCalls  int     `json:"total_calls"`
	Answered    int     `json:"answered"`
	AnswerRate  float64 `json:"answer_rate"`
	AvgDuration float64 `json:"avg_duration"`
}

type AgentStat struct {
	AgentID     string  `json:"agent_id"`
	TotalCalls  int     `json:"total_calls"`
	Answered    int     `json:"answered"`
	AvgDuration float64 `json:"avg_duration"`
}

func (s *Server) registerStatsRoutes() {
	s.mux.HandleFunc("GET /api/v1/stats/daily", s.requireAuth([]string{"admin", "supervisor"}, s.handleDailyStats))
	s.mux.HandleFunc("GET /api/v1/stats/agents", s.requireAuth([]string{"admin", "supervisor"}, s.handleAgentStats))
	s.mux.HandleFunc("GET /api/v1/stats/sla", s.requireAuth([]string{"admin", "supervisor"}, s.handleSLAStats))
}

func (s *Server) handleDailyStats(w http.ResponseWriter, r *http.Request) {
	c := claimsFrom(r)
	calls, _ := s.store.ListCallLogs(domain.CallFilter{TenantID: c.TenantID, Page: 1, PageSize: 10000})

	type acc struct {
		total    int
		answered int
		durSum   int
	}
	byDate := map[string]*acc{}
	for _, call := range calls {
		// Gom theo ngày Việt Nam: gom theo UTC thì cuộc từ 0h đến 7h sáng rơi vào hôm trước.
		day := call.EndedAt.In(campaign.VN).Format("2006-01-02")
		a := byDate[day]
		if a == nil {
			a = &acc{}
			byDate[day] = a
		}
		a.total++
		a.durSum += call.Duration
		if call.Disposition == "ANSWERED" {
			a.answered++
		}
	}

	var out []DailyStat
	for day, a := range byDate {
		out = append(out, DailyStat{
			Date:        day,
			TotalCalls:  a.total,
			Answered:    a.answered,
			AnswerRate:  float64(a.answered) / float64(a.total),
			AvgDuration: float64(a.durSum) / float64(a.total),
		})
	}
	sort.Slice(out, func(i, j int) bool { return out[i].Date < out[j].Date })
	writeJSON(w, http.StatusOK, out)
}

func (s *Server) handleAgentStats(w http.ResponseWriter, r *http.Request) {
	c := claimsFrom(r)
	calls, _ := s.store.ListCallLogs(domain.CallFilter{TenantID: c.TenantID, Page: 1, PageSize: 10000})

	type acc struct {
		total    int
		answered int
		durSum   int
	}
	byAgent := map[string]*acc{}
	for _, call := range calls {
		if call.AgentID == "" {
			continue
		}
		a := byAgent[call.AgentID]
		if a == nil {
			a = &acc{}
			byAgent[call.AgentID] = a
		}
		a.total++
		a.durSum += call.Duration
		if call.Disposition == "ANSWERED" {
			a.answered++
		}
	}

	var out []AgentStat
	for agent, a := range byAgent {
		out = append(out, AgentStat{
			AgentID:     agent,
			TotalCalls:  a.total,
			Answered:    a.answered,
			AvgDuration: float64(a.durSum) / float64(a.total),
		})
	}
	sort.Slice(out, func(i, j int) bool { return out[i].AgentID < out[j].AgentID })
	writeJSON(w, http.StatusOK, out)
}

func (s *Server) handleSLAStats(w http.ResponseWriter, r *http.Request) {
	c := claimsFrom(r)
	threshold := 20
	if raw := r.URL.Query().Get("threshold"); raw != "" {
		if n, err := strconv.Atoi(raw); err == nil && n > 0 && n <= 300 {
			threshold = n
		}
	}
	calls, _ := s.store.ListCallLogs(domain.CallFilter{TenantID: c.TenantID, Page: 1, PageSize: 10000})

	res := SLAStat{ThresholdSeconds: threshold, TotalCalls: len(calls)}
	waitSum := 0
	for _, call := range calls {
		wait := call.Duration - call.Billsec
		if wait < 0 {
			wait = 0
		}
		waitSum += wait
		if call.Disposition == "ANSWERED" {
			res.AnsweredCalls++
			if wait <= threshold {
				res.WithinSLACalls++
			}
		} else {
			res.AbandonedCalls++
		}
	}
	if res.TotalCalls > 0 {
		res.SLAPercent = float64(res.WithinSLACalls) * 100 / float64(res.TotalCalls)
		res.AbandonRate = float64(res.AbandonedCalls) * 100 / float64(res.TotalCalls)
		res.AvgWaitSeconds = float64(waitSum) / float64(res.TotalCalls)
	}
	writeJSON(w, http.StatusOK, res)
}
