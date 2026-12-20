package httpapi

import (
	"bytes"
	"encoding/binary"
	"errors"
	"io"
	"net/http"
	"os"
	"path/filepath"
	"strings"
)

// Lời chào IVR riêng của tenant: backend ghi <dir>/<tenant>/ivr-greeting.wav vào volume
// chung, Asterisk đọc chỉ-đọc ở sounds/tenant/ (xem [ivr-main] trong extensions.conf).

const maxGreetingBytes = 5 << 20 // ~5 phút WAV 8 kHz 16-bit

// WithGreetingsDir bật API lời chào; dir rỗng thì API trả 503.
func WithGreetingsDir(dir string) Option { return func(s *Server) { s.greetingsDir = dir } }

func (s *Server) registerGreetingRoutes() {
	admin := []string{"admin"}
	s.mux.HandleFunc("GET /api/v1/pbx/greeting", s.requireAuth([]string{"admin", "supervisor"}, s.handleGetGreeting))
	s.mux.HandleFunc("PUT /api/v1/pbx/greeting", s.requireAuth(admin, s.handlePutGreeting))
	s.mux.HandleFunc("DELETE /api/v1/pbx/greeting", s.requireAuth(admin, s.handleDeleteGreeting))
}

func (s *Server) greetingPath(tenantID string) string {
	return filepath.Join(s.greetingsDir, tenantID, "ivr-greeting.wav")
}

// validateGreetingWAV: Asterisk phát ".wav" dạng PCM 16-bit, mono, 8000 Hz.
func validateGreetingWAV(b []byte) error {
	if len(b) < 44 || string(b[0:4]) != "RIFF" || string(b[8:12]) != "WAVE" {
		return errors.New("file must be a WAV (RIFF/WAVE)")
	}
	for off := 12; off+8 <= len(b); {
		id, size := string(b[off:off+4]), int(binary.LittleEndian.Uint32(b[off+4:off+8]))
		if id == "fmt " {
			if size < 16 || off+8+16 > len(b) {
				return errors.New("invalid fmt chunk")
			}
			f := b[off+8:]
			format, ch := binary.LittleEndian.Uint16(f[0:2]), binary.LittleEndian.Uint16(f[2:4])
			rate, bits := binary.LittleEndian.Uint32(f[4:8]), binary.LittleEndian.Uint16(f[14:16])
			if format != 1 || ch != 1 || rate != 8000 || bits != 16 {
				return errors.New("WAV must be PCM 16-bit mono 8000 Hz")
			}
			return nil
		}
		off += 8 + size + size%2
	}
	return errors.New("missing fmt chunk")
}

func (s *Server) handleGetGreeting(w http.ResponseWriter, r *http.Request) {
	tenant := claimsFrom(r).TenantID
	if s.greetingsDir == "" {
		writeJSON(w, http.StatusOK, map[string]any{"custom": false})
		return
	}
	st, err := os.Stat(s.greetingPath(tenant))
	if err != nil {
		writeJSON(w, http.StatusOK, map[string]any{"custom": false})
		return
	}
	if r.URL.Query().Get("download") == "1" {
		w.Header().Set("Content-Type", "audio/wav")
		http.ServeFile(w, r, s.greetingPath(tenant))
		return
	}
	writeJSON(w, http.StatusOK, map[string]any{"custom": true, "size": st.Size(), "updated_at": st.ModTime().UTC()})
}

// handlePutGreeting nhận WAV ở body thô (audio/wav) hoặc multipart trường "file".
func (s *Server) handlePutGreeting(w http.ResponseWriter, r *http.Request) {
	if s.greetingsDir == "" {
		writeError(w, http.StatusServiceUnavailable, "greeting storage is not configured")
		return
	}
	r.Body = http.MaxBytesReader(w, r.Body, maxGreetingBytes+1<<20)
	var src io.Reader = r.Body
	if strings.HasPrefix(r.Header.Get("Content-Type"), "multipart/") {
		f, _, err := r.FormFile("file")
		if err != nil {
			writeError(w, http.StatusBadRequest, "multipart field 'file' is required")
			return
		}
		defer f.Close()
		src = f
	}
	var buf bytes.Buffer
	if n, err := io.Copy(&buf, io.LimitReader(src, maxGreetingBytes+1)); err != nil || n > maxGreetingBytes {
		writeError(w, http.StatusRequestEntityTooLarge, "file too large (max 5 MB)")
		return
	}
	if err := validateGreetingWAV(buf.Bytes()); err != nil {
		writeError(w, http.StatusBadRequest, err.Error())
		return
	}
	tenant := claimsFrom(r).TenantID
	if err := writeFileAtomic(s.greetingPath(tenant), buf.Bytes()); err != nil {
		writeError(w, http.StatusInternalServerError, "save greeting failed")
		return
	}
	writeJSON(w, http.StatusOK, map[string]any{"custom": true, "size": buf.Len()})
}

func (s *Server) handleDeleteGreeting(w http.ResponseWriter, r *http.Request) {
	if s.greetingsDir != "" {
		_ = os.Remove(s.greetingPath(claimsFrom(r).TenantID))
	}
	w.WriteHeader(http.StatusNoContent)
}

func writeFileAtomic(path string, data []byte) error {
	if err := os.MkdirAll(filepath.Dir(path), 0o755); err != nil {
		return err
	}
	tmp := path + ".tmp"
	if err := os.WriteFile(tmp, data, 0o644); err != nil {
		return err
	}
	return os.Rename(tmp, path)
}
