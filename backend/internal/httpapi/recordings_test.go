package httpapi

import (
	"net/http"
	"net/http/httptest"
	"os"
	"path/filepath"
	"testing"
	"time"

	"github.com/phucnad9121/kallo/backend/internal/auth"
	"github.com/phucnad9121/kallo/backend/internal/domain"
	"github.com/phucnad9121/kallo/backend/internal/repository"
)

func TestGetRecordingRangeAndTenantIsolation(t *testing.T) {
	wavPath := filepath.Join(t.TempDir(), "sample.wav")
	_ = os.WriteFile(wavPath, []byte("RIFF0123456789ABCDEFGHIJKLMNOPQRSTUVWXYZ"), 0o644)

	st := repository.NewMemoryStore()
	_, _ = st.UpsertCallLog(domain.CallLog{ID: "c1", TenantID: "t1", LinkedID: "l1", RecordingPath: wavPath})

	tm := auth.NewTokenManager("test-secret")
	tokT1, _ := tm.Sign(auth.Claims{Sub: "u1", TenantID: "t1", Role: "agent"}, time.Hour)
	tokT2, _ := tm.Sign(auth.Claims{Sub: "u2", TenantID: "t2", Role: "admin"}, time.Hour)
	srv := NewServer(nil, WithStore(st), WithTokenManager(tm))

	// Tenant khác bị từ chối 403
	reqOther := httptest.NewRequest(http.MethodGet, "/api/v1/calls/c1/recording", nil)
	reqOther.Header.Set("Authorization", "Bearer "+tokT2)
	recOther := httptest.NewRecorder()
	srv.ServeHTTP(recOther, reqOther)
	if recOther.Code != http.StatusForbidden {
		t.Fatalf("other tenant status = %d, want 403", recOther.Code)
	}

	// Đúng tenant + Range header -> 206 Partial Content
	reqRange := httptest.NewRequest(http.MethodGet, "/api/v1/calls/c1/recording", nil)
	reqRange.Header.Set("Authorization", "Bearer "+tokT1)
	reqRange.Header.Set("Range", "bytes=0-3")
	recRange := httptest.NewRecorder()
	srv.ServeHTTP(recRange, reqRange)
	if recRange.Code != http.StatusPartialContent {
		t.Fatalf("range status = %d, want 206", recRange.Code)
	}
	if recRange.Body.String() != "RIFF" {
		t.Fatalf("range body = %q, want RIFF", recRange.Body.String())
	}
}
