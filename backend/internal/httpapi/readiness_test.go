package httpapi

import (
	"context"
	"errors"
	"net/http/httptest"
	"strings"
	"testing"
	"time"
)

func TestReadinessDependencyFailureDoesNotBreakLiveness(t *testing.T) {
	for _, healthy := range []bool{true, false} {
		s := NewServer(nil, WithReadiness(map[string]func(context.Context) error{
			"postgres": func(context.Context) error { return nil },
			"ami": func(context.Context) error {
				if !healthy {
					return errors.New("secret-should-not-be-public")
				}
				return nil
			},
		}))
		w := httptest.NewRecorder()
		s.ServeHTTP(w, httptest.NewRequest("GET", "/ready", nil))
		want := 503
		if healthy {
			want = 200
		}
		if w.Code != want {
			t.Fatal(w.Code, w.Body.String())
		}
		if strings.Contains(w.Body.String(), "secret-should-not-be-public") {
			t.Fatal("dependency detail leaked")
		}
		live := httptest.NewRecorder()
		s.ServeHTTP(live, httptest.NewRequest("GET", "/health", nil))
		if live.Code != 200 {
			t.Fatal("liveness coupled to readiness")
		}
	}
}

func TestReadinessMissingConfigurationAndDeadline(t *testing.T) {
	w := httptest.NewRecorder()
	NewServer(nil).ServeHTTP(w, httptest.NewRequest("GET", "/ready", nil))
	if w.Code != 503 {
		t.Fatal("unconfigured probes must not be ready")
	}
	ctx, cancel := context.WithTimeout(context.Background(), 20*time.Millisecond)
	defer cancel()
	done := make(chan struct{})
	s := NewServer(nil, WithReadiness(map[string]func(context.Context) error{"slow": func(ctx context.Context) error { defer close(done); <-ctx.Done(); return ctx.Err() }}))
	w = httptest.NewRecorder()
	s.ServeHTTP(w, httptest.NewRequest("GET", "/ready", nil).WithContext(ctx))
	if w.Code != 503 {
		t.Fatal("timeout reported ready")
	}
	select {
	case <-done:
	case <-time.After(time.Second):
		t.Fatal("probe not canceled")
	}
}
