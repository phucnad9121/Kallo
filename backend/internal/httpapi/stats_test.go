package httpapi

import (
	"encoding/json"
	"net/http"
	"net/http/httptest"
	"testing"
	"time"

	"github.com/phucnad9121/kallo/backend/internal/auth"
	"github.com/phucnad9121/kallo/backend/internal/domain"
	"github.com/phucnad9121/kallo/backend/internal/repository"
)

func TestDailyAndAgentStats(t *testing.T) {
	st := repository.NewMemoryStore()
	day := time.Date(2026, 12, 11, 10, 0, 0, 0, time.UTC)
	_, _ = st.UpsertCallLog(domain.CallLog{ID: "c1", TenantID: "t1", LinkedID: "l1", AgentID: "101", Disposition: "ANSWERED", Duration: 30, EndedAt: day})
	_, _ = st.UpsertCallLog(domain.CallLog{ID: "c2", TenantID: "t1", LinkedID: "l2", AgentID: "101", Disposition: "NO_ANSWER", Duration: 10, EndedAt: day})

	tm := auth.NewTokenManager("test-secret")
	tok, _ := tm.Sign(auth.Claims{Sub: "u1", TenantID: "t1", Role: "supervisor"}, time.Hour)
	srv := NewServer(nil, WithStore(st), WithTokenManager(tm))

	reqDaily := httptest.NewRequest(http.MethodGet, "/api/v1/stats/daily", nil)
	reqDaily.Header.Set("Authorization", "Bearer "+tok)
	recDaily := httptest.NewRecorder()
	srv.ServeHTTP(recDaily, reqDaily)
	if recDaily.Code != http.StatusOK {
		t.Fatalf("daily stats status = %d, want 200", recDaily.Code)
	}
	var daily []DailyStat
	_ = json.NewDecoder(recDaily.Body).Decode(&daily)
	if len(daily) != 1 || daily[0].TotalCalls != 2 || daily[0].Answered != 1 || daily[0].AvgDuration != 20 {
		t.Fatalf("unexpected daily stats: %+v", daily)
	}

	reqAgent := httptest.NewRequest(http.MethodGet, "/api/v1/stats/agents", nil)
	reqAgent.Header.Set("Authorization", "Bearer "+tok)
	recAgent := httptest.NewRecorder()
	srv.ServeHTTP(recAgent, reqAgent)
	var agents []AgentStat
	_ = json.NewDecoder(recAgent.Body).Decode(&agents)
	if len(agents) != 1 || agents[0].AgentID != "101" || agents[0].TotalCalls != 2 || agents[0].Answered != 1 {
		t.Fatalf("unexpected agent stats: %+v", agents)
	}
}

// Cuộc gọi lúc 1h sáng giờ Việt Nam phải tính vào đúng ngày đó, không phải hôm trước (UTC).
func TestDailyStatsUsesVietnamDay(t *testing.T) {
	store, tm := repository.NewMemoryStore(), auth.NewTokenManager("test-secret")
	_, _ = store.UpsertCallLog(domain.CallLog{
		ID: "c1", TenantID: "t1", Disposition: "ANSWERED",
		EndedAt: time.Date(2026, 12, 23, 18, 0, 0, 0, time.UTC),
	})
	tok, _ := tm.Sign(auth.Claims{Sub: "u", TenantID: "t1", Role: "admin"}, time.Hour)
	req := httptest.NewRequest(http.MethodGet, "/api/v1/stats/daily", nil)
	req.Header.Set("Authorization", "Bearer "+tok)
	rr := httptest.NewRecorder()
	NewServer(nil, WithStore(store), WithTokenManager(tm)).ServeHTTP(rr, req)
	var out []DailyStat
	_ = json.Unmarshal(rr.Body.Bytes(), &out)
	if len(out) != 1 || out[0].Date != "2026-12-24" {
		t.Fatalf("muốn 1 dòng ngày 2026-12-24, nhận %+v", out)
	}
}
