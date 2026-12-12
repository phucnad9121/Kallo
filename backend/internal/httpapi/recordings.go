package httpapi

import (
	"net/http"
	"os"
	"path/filepath"
)

func (s *Server) handleGetRecording(w http.ResponseWriter, r *http.Request) {
	c := claimsFrom(r)
	id := r.PathValue("id")
	call, err := s.store.GetCallLog(id)
	if err != nil {
		writeError(w, http.StatusNotFound, "call not found")
		return
	}
	if call.TenantID != c.TenantID {
		writeError(w, http.StatusForbidden, "forbidden")
		return
	}
	if call.RecordingPath == "" {
		writeError(w, http.StatusNotFound, "recording not available")
		return
	}
	f, err := os.Open(call.RecordingPath)
	if err != nil {
		writeError(w, http.StatusNotFound, "recording file missing")
		return
	}
	defer f.Close()

	info, err := f.Stat()
	if err != nil {
		writeError(w, http.StatusInternalServerError, "stat recording failed")
		return
	}
	w.Header().Set("Content-Type", "audio/wav")
	http.ServeContent(w, r, filepath.Base(call.RecordingPath), info.ModTime(), f)
}
