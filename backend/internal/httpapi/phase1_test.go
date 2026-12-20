package httpapi

import (
	"bytes"
	"context"
	"encoding/json"
	"net/http"
	"net/http/httptest"
	"testing"
	"time"

	"github.com/phucnad9121/kallo/backend/internal/auth"
	"github.com/phucnad9121/kallo/backend/internal/domain"
	"github.com/phucnad9121/kallo/backend/internal/repository"
)

type fakeBlacklistSyncer struct {
	puts map[string]string
	dels []string
}

func (f *fakeBlacklistSyncer) DBPut(_ context.Context, family, key, val string) error {
	if f.puts == nil {
		f.puts = map[string]string{}
	}
	f.puts[family+"/"+key] = val
	return nil
}

func (f *fakeBlacklistSyncer) DBDel(_ context.Context, family, key string) error {
	f.dels = append(f.dels, family+"/"+key)
	return nil
}

type fakeSpyCtrl struct {
	lastSup, lastTarget, lastMode string
}

func (f *fakeSpyCtrl) ChanSpy(_ context.Context, _, sup, target, mode string) error {
	f.lastSup, f.lastTarget, f.lastMode = sup, target, mode
	return nil
}

func TestPhase1CorePBXEndpoints(t *testing.T) {
	store := repository.NewMemoryStore()
	tm := auth.NewTokenManager("test-secret")
	blSync := &fakeBlacklistSyncer{}
	spy := &fakeSpyCtrl{}

	now := time.Now().UTC()
	_, _ = store.UpsertCallLog(domain.CallLog{
		ID: "c1", TenantID: "t1", LinkedID: "l1", Caller: "0901", Callee: "101",
		Disposition: "ANSWERED", Duration: 40, Billsec: 30, EndedAt: now, // wait=10s <= 20s
	})
	_, _ = store.UpsertCallLog(domain.CallLog{
		ID: "c2", TenantID: "t1", LinkedID: "l2", Caller: "0902", Callee: "102",
		Disposition: "NO_ANSWER", Duration: 25, Billsec: 0, EndedAt: now.Add(-time.Minute),
	})

	srv := NewServer(nil, WithStore(store), WithTokenManager(tm), WithBlacklistSyncer(blSync), WithSpyController(spy))
	adminTok, _ := tm.Sign(auth.Claims{Sub: "u-admin", TenantID: "t1", Role: "admin"}, time.Hour)
	agentTok, _ := tm.Sign(auth.Claims{Sub: "u-agent", TenantID: "t1", Role: "agent"}, time.Hour)

	doReq := func(method, path, tok string, body any) *httptest.ResponseRecorder {
		var buf bytes.Buffer
		if body != nil {
			_ = json.NewEncoder(&buf).Encode(body)
		}
		req := httptest.NewRequest(method, path, &buf)
		if tok != "" {
			req.Header.Set("Authorization", "Bearer "+tok)
		}
		rr := httptest.NewRecorder()
		srv.ServeHTTP(rr, req)
		return rr
	}

	// 1. Business Hours
	rr := doReq(http.MethodPut, "/api/v1/pbx/business-hours", adminTok, BusinessHours{
		Enabled: true, Days: "mon-sat", StartTime: "08:30", EndTime: "17:30",
	})
	if rr.Code != http.StatusOK {
		t.Fatalf("business-hours PUT expected 200, got %d", rr.Code)
	}
	rr = doReq(http.MethodGet, "/api/v1/pbx/business-hours", agentTok, nil)
	if rr.Code != http.StatusOK || !bytes.Contains(rr.Body.Bytes(), []byte("mon-sat")) {
		t.Fatalf("business-hours GET unexpected: %d %s", rr.Code, rr.Body.String())
	}
	if blSync.puts["pbx/t1/bh_times"] != "08:30-17:30" || blSync.puts["pbx/t1/bh_days"] != "mon-sat" || blSync.puts["pbx/t1/bh_enabled"] != "1" {
		t.Fatalf("business-hours AstDB sync unexpected: %+v", blSync.puts)
	}
	for _, bad := range []BusinessHours{
		{Days: "mon-fri", StartTime: "8h", EndTime: "17:30"},
		{Days: "monday", StartTime: "08:00", EndTime: "17:30"},
		{Days: "mon-fri", StartTime: "08:00", EndTime: "25:00"},
	} {
		if rr = doReq(http.MethodPut, "/api/v1/pbx/business-hours", adminTok, bad); rr.Code != http.StatusBadRequest {
			t.Fatalf("business-hours %+v expected 400, got %d", bad, rr.Code)
		}
	}

	// 2. Callbacks
	rr = doReq(http.MethodGet, "/api/v1/callbacks?status=pending", agentTok, nil)
	if rr.Code != http.StatusOK {
		t.Fatalf("callbacks list expected 200, got %d", rr.Code)
	}
	var cbs []CallbackItem
	_ = json.Unmarshal(rr.Body.Bytes(), &cbs)
	if len(cbs) != 1 || cbs[0].Caller != "0902" {
		t.Fatalf("expected 1 missed callback for 0902, got %+v", cbs)
	}
	rr = doReq(http.MethodPost, "/api/v1/callbacks/"+cbs[0].CallID+"/complete", agentTok, nil)
	if rr.Code != http.StatusOK {
		t.Fatalf("callback complete expected 200, got %d", rr.Code)
	}

	// 3. Blacklist + AstDB sync
	rr = doReq(http.MethodPost, "/api/v1/blacklist", adminTok, map[string]string{"number": "0999", "reason": "spam"})
	if rr.Code != http.StatusCreated || blSync.puts["blacklist/t1/0999"] != "spam" {
		t.Fatalf("blacklist add failed: %d %+v", rr.Code, blSync.puts)
	}
	rr = doReq(http.MethodDelete, "/api/v1/blacklist/0999", adminTok, nil)
	if rr.Code != http.StatusNoContent || len(blSync.dels) != 1 {
		t.Fatalf("blacklist delete failed: %d %+v", rr.Code, blSync.dels)
	}

	// 4. Queue SLA
	rr = doReq(http.MethodGet, "/api/v1/stats/sla?threshold=20", adminTok, nil)
	if rr.Code != http.StatusOK {
		t.Fatalf("sla expected 200, got %d", rr.Code)
	}
	var sla SLAStat
	_ = json.Unmarshal(rr.Body.Bytes(), &sla)
	if sla.TotalCalls != 2 || sla.WithinSLACalls != 1 || sla.AbandonedCalls != 1 {
		t.Fatalf("unexpected sla stats: %+v", sla)
	}

	// 5. ChanSpy (agent forbidden, admin allowed)
	rr = doReq(http.MethodPost, "/api/v1/calls/chanspy", agentTok, map[string]string{
		"supervisor_ext": "101", "target_ext": "102", "mode": "whisper",
	})
	if rr.Code != http.StatusForbidden {
		t.Fatalf("expected 403 for agent chanspy, got %d", rr.Code)
	}
	rr = doReq(http.MethodPost, "/api/v1/calls/chanspy", adminTok, map[string]string{
		"supervisor_ext": "101", "target_ext": "102", "mode": "whisper",
	})
	if rr.Code != http.StatusOK || spy.lastMode != "whisper" || spy.lastTarget != "102" {
		t.Fatalf("chanspy failed: %d %+v", rr.Code, spy)
	}
}
