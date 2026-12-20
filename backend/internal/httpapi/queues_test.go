package httpapi

import (
	"context"
	"net/http"
	"net/http/httptest"
	"strings"
	"testing"
	"time"

	"github.com/phucnad9121/kallo/backend/internal/auth"
)

type fakeQueueSyncer struct {
	added   []string
	removed []string
}

func (f *fakeQueueSyncer) QueueAdd(_ context.Context, queueName, ext string) error {
	f.added = append(f.added, queueName+":"+ext)
	return nil
}

func (f *fakeQueueSyncer) QueueRemove(_ context.Context, queueName, ext string) error {
	f.removed = append(f.removed, queueName+":"+ext)
	return nil
}

func TestQueueCRUDAndMemberSync(t *testing.T) {
	tm := auth.NewTokenManager("test-secret")
	tok, _ := tm.Sign(auth.Claims{Sub: "u1", TenantID: "default", Role: "admin"}, time.Hour)
	syncer := &fakeQueueSyncer{}
	srv := NewServer(nil, WithTokenManager(tm), WithQueueSyncer(syncer))

	reqCreate := httptest.NewRequest(http.MethodPost, "/api/v1/queues", strings.NewReader(`{"name":"sales","strategy":"leastrecent"}`))
	reqCreate.Header.Set("Authorization", "Bearer "+tok)
	rec := httptest.NewRecorder()
	srv.ServeHTTP(rec, reqCreate)
	if rec.Code != http.StatusCreated {
		t.Fatalf("create queue status = %d, want 201", rec.Code)
	}

	reqAdd := httptest.NewRequest(http.MethodPost, "/api/v1/queues/q-sales/members", strings.NewReader(`{"extension":"101"}`))
	reqAdd.Header.Set("Authorization", "Bearer "+tok)
	recAdd := httptest.NewRecorder()
	srv.ServeHTTP(recAdd, reqAdd)
	if recAdd.Code != http.StatusNoContent {
		t.Fatalf("add member status = %d, want 204", recAdd.Code)
	}
	if len(syncer.added) != 1 || syncer.added[0] != "sales:101@default.kallo.local" {
		t.Fatalf("expected syncer QueueAdd sales:101, got %+v", syncer.added)
	}
}
