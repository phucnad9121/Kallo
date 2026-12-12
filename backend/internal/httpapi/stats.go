package httpapi

import (
	"net/http"
	"sort"

	"github.com/phucnad9121/kallo/backend/internal/domain"
)

type DailyStat struct {
	Date         string  `json:"date"`
	TotalCalls   int     `json:"total_calls"`
	Answered     int     `json:"answered"`
	AnswerRate   float64 `json:"answer_rate"`
	AvgDuration  float64 `json:"avg_duration"`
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
		day := call.EndedAt.UTC().Format("2006-01-02")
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
