package httpapi

import (
	"context"
	"net/http"
	"time"
)

// WithReadiness khai báo dependency bắt buộc. Liveness /health không dùng để kết luận media tốt.
func WithReadiness(checks map[string]func(context.Context) error) Option {
	return func(s *Server) {
		s.readiness = make(map[string]func(context.Context) error, len(checks))
		for key, check := range checks {
			s.readiness[key] = check
		}
	}
}

func (s *Server) handleReadiness(w http.ResponseWriter, r *http.Request) {
	ctx, cancel := context.WithTimeout(r.Context(), 2*time.Second)
	defer cancel()
	type result struct {
		name string
		ok   bool
	}
	results := make(chan result, len(s.readiness))
	states := map[string]string{}
	for name, check := range s.readiness {
		states[name] = "down"
		go func(name string, check func(context.Context) error) {
			results <- result{name: name, ok: check != nil && check(ctx) == nil}
		}(name, check)
	}
	remaining := len(s.readiness)
	for remaining > 0 {
		select {
		case result := <-results:
			if result.ok {
				states[result.name] = "up"
			}
			remaining--
		case <-ctx.Done():
			remaining = 0
		}
	}
	ready := len(states) > 0 && ctx.Err() == nil // Không báo ready khi probe chưa cấu hình/đã quá hạn.
	for _, state := range states {
		ready = ready && state == "up"
	}
	status, code := "not_ready", http.StatusServiceUnavailable
	if ready {
		status, code = "ready", http.StatusOK
	}
	w.Header().Set("Cache-Control", "no-store")
	writeJSON(w, code, map[string]any{"status": status, "dependencies": states, "scope": "control_paths_not_audio"})
}
