package httpapi

import (
	"context"
	"errors"
	"net/http"
	"net/http/httptest"
	"strings"
	"testing"
	"time"

	"github.com/phucnad9121/kallo/backend/internal/auth"
	"github.com/phucnad9121/kallo/backend/internal/domain"
)

type fakeBlacklistDB struct {
	rows map[string]domain.BlacklistEntry
	err  error
}

func (f *fakeBlacklistDB) SaveBlacklist(e domain.BlacklistEntry) error {
	if f.err == nil {
		f.rows[e.TenantID+"/"+e.Number] = e
	}
	return f.err
}

func (f *fakeBlacklistDB) DeleteBlacklist(tenantID, number string) error {
	if f.err == nil {
		delete(f.rows, tenantID+"/"+number)
	}
	return f.err
}

func (f *fakeBlacklistDB) LoadBlacklist() ([]domain.BlacklistEntry, error) {
	var out []domain.BlacklistEntry
	for _, e := range f.rows {
		out = append(out, e)
	}
	return out, f.err
}

func TestBlacklistSurvivesRestart(t *testing.T) {
	db := &fakeBlacklistDB{rows: map[string]domain.BlacklistEntry{}}
	tm := auth.NewTokenManager("test-secret")
	tok, _ := tm.Sign(auth.Claims{Sub: "adm", TenantID: "t1", Role: "admin"}, time.Hour)
	call := func(s *Server, method, path, body string) *httptest.ResponseRecorder {
		req := httptest.NewRequest(method, "/api/v1/blacklist"+path, strings.NewReader(body))
		req.Header.Set("Authorization", "Bearer "+tok)
		w := httptest.NewRecorder()
		s.ServeHTTP(w, req)
		return w
	}
	first := NewServer(nil, WithTokenManager(tm), WithBlacklistStore(db), WithBlacklistSyncer(&fakeBlacklistSyncer{}))
	if w := call(first, "POST", "", `{"number":"+84 901.234.567","reason":"spam"}`); w.Code != http.StatusCreated {
		t.Fatalf("add: %d %s", w.Code, w.Body)
	}
	for _, bad := range []string{`{"number":""}`, `{"number":"abc"}`, `{"number":"0901\r\nAction: Reload"}`} {
		if w := call(first, "POST", "", bad); w.Code != http.StatusBadRequest {
			t.Fatalf("%s accepted: %d", bad, w.Code)
		}
	}

	// Khởi động lại backend với AstDB trống: danh sách còn nguyên và được đẩy lại xuống Asterisk.
	sync := &fakeBlacklistSyncer{}
	second := NewServer(nil, WithTokenManager(tm), WithBlacklistStore(db), WithBlacklistSyncer(sync))
	if n, err := second.LoadBlacklist(); n != 1 || err != nil {
		t.Fatalf("load n=%d err=%v", n, err)
	}
	if err := second.SyncBlacklist(context.Background()); err != nil || sync.puts["blacklist/t1/0901234567"] != "spam" {
		t.Fatalf("sync err=%v puts=%v", err, sync.puts)
	}
	if w := call(second, "GET", "", ""); !strings.Contains(w.Body.String(), `"0901234567"`) {
		t.Fatalf("list=%s", w.Body)
	}

	// DB lỗi: báo lỗi, không báo thành công giả.
	db.err = errors.New("db down")
	if w := call(second, "POST", "", `{"number":"0902222222"}`); w.Code != http.StatusInternalServerError || len(second.blStore.list("t1")) != 1 {
		t.Fatalf("db error: %d", w.Code)
	}
	db.err = nil
	if w := call(second, "DELETE", "/0901234567", ""); w.Code != http.StatusNoContent || len(db.rows) != 0 || len(second.blStore.list("t1")) != 0 {
		t.Fatalf("delete: %d rows=%v", w.Code, db.rows)
	}
}
