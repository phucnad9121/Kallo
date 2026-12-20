package httpapi

import (
	"bytes"
	"encoding/binary"
	"net/http"
	"net/http/httptest"
	"os"
	"path/filepath"
	"testing"
	"time"

	"github.com/phucnad9121/kallo/backend/internal/auth"
)

func wav(rate uint32, ch uint16, samples int) []byte {
	var b bytes.Buffer
	data := samples * 2 * int(ch)
	b.WriteString("RIFF")
	_ = binary.Write(&b, binary.LittleEndian, uint32(36+data))
	b.WriteString("WAVEfmt ")
	for _, v := range []any{uint32(16), uint16(1), ch, rate, rate * uint32(ch) * 2, ch * 2, uint16(16)} {
		_ = binary.Write(&b, binary.LittleEndian, v)
	}
	b.WriteString("data")
	_ = binary.Write(&b, binary.LittleEndian, uint32(data))
	b.Write(make([]byte, data))
	return b.Bytes()
}

func TestGreetingUploadPerTenant(t *testing.T) {
	dir := t.TempDir()
	tm := auth.NewTokenManager("test-secret-for-greeting-0123456789abcdef")
	srv := NewServer(nil, WithTokenManager(tm), WithGreetingsDir(dir))
	acme, _ := tm.Sign(auth.Claims{Sub: "u", TenantID: "acme", Role: "admin"}, time.Hour)
	sup, _ := tm.Sign(auth.Claims{Sub: "s", TenantID: "acme", Role: "supervisor"}, time.Hour)
	put := func(tok string, body []byte) int {
		req := httptest.NewRequest("PUT", "/api/v1/pbx/greeting", bytes.NewReader(body))
		req.Header.Set("Authorization", "Bearer "+tok)
		req.Header.Set("Content-Type", "audio/wav")
		rec := httptest.NewRecorder()
		srv.ServeHTTP(rec, req)
		return rec.Code
	}
	if c := put(acme, wav(16000, 1, 800)); c != http.StatusBadRequest {
		t.Fatalf("16 kHz phải 400: %d", c)
	}
	if c := put(acme, []byte("not a wav file at all, definitely not RIFF data....")); c != http.StatusBadRequest {
		t.Fatalf("không phải WAV phải 400: %d", c)
	}
	if c := put(sup, wav(8000, 1, 800)); c != http.StatusForbidden {
		t.Fatalf("supervisor không được tải lên: %d", c)
	}
	if c := put(acme, wav(8000, 1, 800)); c != http.StatusOK {
		t.Fatalf("tải lên WAV hợp lệ: %d", c)
	}
	if _, err := os.Stat(filepath.Join(dir, "acme", "ivr-greeting.wav")); err != nil {
		t.Fatalf("file phải nằm trong thư mục tenant: %v", err)
	}
	if rec := call(t, srv, "GET", "/api/v1/pbx/greeting", sup, ""); !bytes.Contains(rec.Body.Bytes(), []byte(`"custom":true`)) {
		t.Fatalf("GET: %s", rec.Body.String())
	}
	call(t, srv, "DELETE", "/api/v1/pbx/greeting", acme, "")
	if _, err := os.Stat(filepath.Join(dir, "acme", "ivr-greeting.wav")); !os.IsNotExist(err) {
		t.Fatal("DELETE phải xóa file")
	}
}
