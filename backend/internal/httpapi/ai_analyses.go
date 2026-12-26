package httpapi

import (
	"encoding/json"
	"errors"
	"io"
	"mime"
	"net/http"
	"os"
	"path/filepath"
	"strconv"
	"strings"
	"time"

	"github.com/phucnad9121/kallo/backend/internal/ai/model"
	"github.com/phucnad9121/kallo/backend/internal/ai/report"
	"github.com/phucnad9121/kallo/backend/internal/ai/review"
	"github.com/phucnad9121/kallo/backend/internal/ai/service"
	"github.com/phucnad9121/kallo/backend/internal/ai/store"
)

func (s *Server) registerAIAnalysisRoutes() {
	managers := []string{"admin", "supervisor", roleIntegration}
	readers := append([]string{"agent"}, managers...)
	widget := []string{roleWidget, roleWidgetEditor}
	s.mux.HandleFunc("POST /api/v1/ai/analyses", s.requireAuth(managers, s.withAI(s.handleSubmitAnalysis)))
	s.mux.HandleFunc("GET /api/v1/ai/analyses", s.requireAuth(managers, s.withAI(s.handleListAnalyses)))
	s.mux.HandleFunc("GET /api/v1/ai/reports", s.requireAuth(managers, s.withAI(s.handleAIReport)))
	s.mux.HandleFunc("GET /api/v1/ai/analyses/{id}", s.requireAnalysisAuth(readers, widget, s.withAI(s.handleGetAnalysis)))
	s.mux.HandleFunc("GET /api/v1/ai/analyses/{id}/audio", s.requireAnalysisAuth(readers, widget, s.withAI(s.handleAnalysisAudio)))
	s.mux.HandleFunc("PATCH /api/v1/ai/analyses/{id}/review", s.requireAnalysisAuth(readers, []string{roleWidgetEditor}, s.withAI(s.handleReviewAnalysis)))
	s.mux.HandleFunc("POST /api/v1/ai/analyses/{id}/retry", s.requireAuth(managers, s.withAI(s.handleRetryAnalysis)))
	s.mux.HandleFunc("POST /api/v1/ai/analyses/{id}/widget-token", s.requireAuth(managers, s.withAI(s.handleCreateWidgetToken)))
	s.mux.HandleFunc("DELETE /api/v1/ai/analyses/{id}", s.requireAuth([]string{"admin", roleIntegration}, s.withAI(s.handleDeleteAnalysis)))
}

// handleSubmitAnalysis nhận multipart (file ghi âm) hoặc JSON (bản chữ có sẵn).
func (s *Server) handleSubmitAnalysis(w http.ResponseWriter, r *http.Request) {
	var in service.Submission
	kind, _, _ := mime.ParseMediaType(r.Header.Get("Content-Type"))
	if kind == "multipart/form-data" {
		r.Body = http.MaxBytesReader(w, r.Body, 2*service.MaxAudioBytes+1<<20)
		// Phần vượt 8 MB được ghi tạm ra đĩa, không giữ cả file trong bộ nhớ.
		if err := r.ParseMultipartForm(8 << 20); err != nil {
			writeError(w, http.StatusBadRequest, "invalid multipart form")
			return
		}
		defer r.MultipartForm.RemoveAll()
		in = service.Submission{
			ExternalRef: r.FormValue("external_ref"), ProfileID: r.FormValue("profile"), Direction: r.FormValue("direction"),
			Language: r.FormValue("language"), AgentID: r.FormValue("agent_id"),
			KnownPhones: commaList(r.FormValue("known_phones")), KnownNames: commaList(r.FormValue("known_names")),
		}
		if v := r.FormValue("occurred_at"); v != "" {
			t, err := time.Parse(time.RFC3339, v)
			if err != nil {
				writeError(w, http.StatusBadRequest, "occurred_at must be RFC3339")
				return
			}
			in.OccurredAt = t
		}
		for name, dst := range map[string]*io.Reader{"audio": &in.Audio, "audio_caller": &in.Caller, "audio_callee": &in.Callee} {
			f, _, err := r.FormFile(name)
			if errors.Is(err, http.ErrMissingFile) {
				continue
			}
			if err != nil {
				writeError(w, http.StatusBadRequest, "invalid file "+name)
				return
			}
			defer f.Close()
			*dst = f
		}
	} else if err := json.NewDecoder(http.MaxBytesReader(w, r.Body, 5<<20)).Decode(&in); err != nil {
		writeError(w, http.StatusBadRequest, "invalid json")
		return
	}
	a, err := s.ai.Submit(claimsFrom(r).TenantID, in)
	if err != nil {
		s.writeAIError(w, err)
		return
	}
	writeJSON(w, http.StatusAccepted, map[string]string{"analysis_id": a.ID, "external_ref": a.ExternalRef, "status": a.Status})
}

func commaList(v string) []string {
	var out []string
	for _, p := range strings.Split(v, ",") {
		if p = strings.TrimSpace(p); p != "" {
			out = append(out, p)
		}
	}
	return out
}

// analysisFilter đọc bộ lọc chung của danh sách và báo cáo từ query string.
func analysisFilter(r *http.Request) (store.Filter, error) {
	q := r.URL.Query()
	f := store.Filter{
		TenantID: claimsFrom(r).TenantID, AgentID: q.Get("agent_id"), Source: q.Get("source"), Status: q.Get("status"),
		Topic: q.Get("topic"), Sentiment: q.Get("sentiment"), Alert: q.Get("alert"), Criterion: q.Get("criterion"),
		Result: q.Get("result"), NeedsReview: q.Get("needs_review") == "true", ExternalRef: q.Get("external_ref"),
	}
	for name, dst := range map[string]*time.Time{"since": &f.Since, "until": &f.Until} {
		if v := q.Get(name); v != "" {
			t, err := time.Parse(time.RFC3339, v)
			if err != nil {
				return f, errors.New(name + " must be RFC3339")
			}
			*dst = t
		}
	}
	return f, nil
}

// analysisRow là một dòng danh sách: đủ để quét mắt, không kèm bản chữ.
type analysisRow struct {
	model.Result
	Segments      *struct{} `json:"segments,omitempty"` // ẩn trường cùng tên của Result
	PendingReview int       `json:"pending_review"`
}

func (s *Server) handleListAnalyses(w http.ResponseWriter, r *http.Request) {
	f, err := analysisFilter(r)
	if err != nil {
		writeError(w, http.StatusBadRequest, err.Error())
		return
	}
	all, err := s.ai.Store.List(f)
	if err != nil {
		s.writeAIError(w, err)
		return
	}
	page, _ := strconv.Atoi(r.URL.Query().Get("page"))
	size, _ := strconv.Atoi(r.URL.Query().Get("page_size"))
	if size < 1 || size > 100 {
		size = 20
	}
	page = max(page, 1)
	from := min((page-1)*size, len(all))
	items := []analysisRow{}
	for _, a := range all[from:min(from+size, len(all))] {
		res, err := s.ai.Result(a, false)
		if err != nil {
			s.writeAIError(w, err)
			return
		}
		items = append(items, analysisRow{Result: res, PendingReview: store.PendingReview(a)})
	}
	writeJSON(w, http.StatusOK, map[string]any{"items": items, "total": len(all), "page": page, "page_size": size})
}

// handleAIReport tổng hợp theo đúng bộ lọc của danh sách; tz là số phút lệch UTC của người xem, dùng để chia ngày.
func (s *Server) handleAIReport(w http.ResponseWriter, r *http.Request) {
	f, err := analysisFilter(r)
	if err != nil {
		writeError(w, http.StatusBadRequest, err.Error())
		return
	}
	offset := 7 * 60
	if v := r.URL.Query().Get("tz"); v != "" {
		if offset, err = strconv.Atoi(v); err != nil || offset < -14*60 || offset > 14*60 {
			writeError(w, http.StatusBadRequest, "tz must be minutes from UTC")
			return
		}
	}
	all, err := s.ai.Store.List(f)
	if err != nil {
		s.writeAIError(w, err)
		return
	}
	writeJSON(w, http.StatusOK, report.Build(all, time.FixedZone("viewer", offset*60)))
}

func (s *Server) ownAnalysis(w http.ResponseWriter, r *http.Request) (model.Analysis, bool) {
	a, err := s.ai.Store.Get(claimsFrom(r).TenantID, r.PathValue("id"))
	if err != nil {
		s.writeAIError(w, err)
		return a, false
	}
	return a, true
}

func (s *Server) handleGetAnalysis(w http.ResponseWriter, r *http.Request) {
	if a, ok := s.ownAnalysis(w, r); ok {
		s.writeAnalysis(w, r, http.StatusOK, a)
	}
}

// handleAnalysisAudio phát ghi âm, hỗ trợ HTTP Range để tua.
func (s *Server) handleAnalysisAudio(w http.ResponseWriter, r *http.Request) {
	a, ok := s.ownAnalysis(w, r)
	if !ok {
		return
	}
	f, err := os.Open(a.Audio.Mixed)
	if err != nil {
		writeError(w, http.StatusNotFound, "recording not available")
		return
	}
	defer f.Close()
	info, err := f.Stat()
	if err != nil || info.IsDir() {
		writeError(w, http.StatusNotFound, "recording not available")
		return
	}
	types := map[string]string{".wav": "audio/wav", ".mp3": "audio/mpeg", ".m4a": "audio/mp4", ".ogg": "audio/ogg", ".webm": "audio/webm", ".flac": "audio/flac"}
	if t := types[filepath.Ext(a.Audio.Mixed)]; t != "" {
		w.Header().Set("Content-Type", t)
	}
	w.Header().Set("Cache-Control", "private, no-store")
	http.ServeContent(w, r, "", info.ModTime(), f)
}

func (s *Server) handleReviewAnalysis(w http.ResponseWriter, r *http.Request) {
	var p review.Patch
	if err := decodeJSON(r, &p); err != nil {
		writeError(w, http.StatusBadRequest, "invalid json")
		return
	}
	a, ok := s.ownAnalysis(w, r)
	if !ok {
		return
	}
	rev, err := review.Apply(a, p, claimsFrom(r).Sub, time.Now().UTC())
	if err != nil {
		writeError(w, http.StatusBadRequest, err.Error())
		return
	}
	if err := s.ai.Store.SaveReview(a.TenantID, a.ID, rev); err != nil {
		s.writeAIError(w, err)
		return
	}
	a.Review = rev
	s.writeAnalysis(w, r, http.StatusOK, a)
}

func (s *Server) handleRetryAnalysis(w http.ResponseWriter, r *http.Request) {
	var req struct {
		FromStep string `json:"from_step"`
		Profile  string `json:"profile"`
	}
	if r.ContentLength != 0 {
		if err := decodeJSON(r, &req); err != nil {
			writeError(w, http.StatusBadRequest, "invalid json")
			return
		}
	}
	id := r.PathValue("id")
	if err := s.ai.Retry(claimsFrom(r).TenantID, id, req.FromStep, req.Profile); err != nil {
		s.writeAIError(w, err)
		return
	}
	writeJSON(w, http.StatusAccepted, map[string]string{"analysis_id": id, "status": model.StatusPending})
}

func (s *Server) handleDeleteAnalysis(w http.ResponseWriter, r *http.Request) {
	c := claimsFrom(r)
	if err := s.ai.Delete(c.TenantID, r.PathValue("id")); err != nil {
		s.writeAIError(w, err)
		return
	}
	s.logger.Info("ai analysis deleted", "tenant_id", c.TenantID, "user", c.Sub, "analysis_id", r.PathValue("id"))
	w.WriteHeader(http.StatusNoContent)
}
