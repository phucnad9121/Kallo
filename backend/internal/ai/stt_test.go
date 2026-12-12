package ai

import (
	"context"
	"net/http"
	"net/http/httptest"
	"path/filepath"
	"testing"
)

func TestGroqSTTClientTranscribeVerboseJSON(t *testing.T) {
	srv := httptest.NewServer(http.HandlerFunc(func(w http.ResponseWriter, r *http.Request) {
		if r.Header.Get("Authorization") != "Bearer test-key" {
			http.Error(w, "unauthorized", http.StatusUnauthorized)
			return
		}
		if err := r.ParseMultipartForm(1 << 20); err != nil {
			http.Error(w, err.Error(), http.StatusBadRequest)
			return
		}
		if r.FormValue("language") != "vi" || r.FormValue("response_format") != "verbose_json" {
			http.Error(w, "unexpected form fields", http.StatusBadRequest)
			return
		}
		w.Header().Set("Content-Type", "application/json")
		_, _ = w.Write([]byte(`{
			"text": "Xin chào tôi muốn tư vấn gói tổng đài",
			"segments": [
				{"start": 0.0, "end": 1.2, "text": "Xin chào"},
				{"start": 1.2, "end": 3.5, "text": "tôi muốn tư vấn gói tổng đài"}
			]
		}`))
	}))
	defer srv.Close()

	client := NewGroqSTTClient("test-key")
	client.BaseURL = srv.URL

	sampleWav := filepath.Join("..", "..", "..", "infra", "asterisk", "sounds", "ivr-greeting.wav")
	res, err := client.Transcribe(context.Background(), sampleWav)
	if err != nil {
		t.Fatalf("Transcribe failed: %v", err)
	}
	if len(res.Segments) != 2 || res.Segments[0].Text != "Xin chào" || res.Segments[1].End != 3.5 {
		t.Fatalf("unexpected STTResult: %+v", res)
	}
}
