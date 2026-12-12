package ai

import (
	"bytes"
	"context"
	"encoding/json"
	"fmt"
	"io"
	"mime/multipart"
	"net/http"
	"os"
	"path/filepath"
	"strings"
)

const MaxGroqAudioBytes = 25 * 1024 * 1024 // Giới hạn 25MB của Groq Whisper API

// STTResult chứa toàn văn bản và danh sách đoạn có mốc thời gian từ Whisper.
type STTResult struct {
	Text     string    `json:"text"`
	Segments []Segment `json:"segments"`
}

// GroqSTTClient gọi endpoint Speech-to-Text tương thích OpenAI của Groq Whisper.
type GroqSTTClient struct {
	BaseURL    string
	APIKey     string
	Model      string
	Language   string
	HTTPClient *http.Client
}

func NewGroqSTTClient(apiKey string) *GroqSTTClient {
	return &GroqSTTClient{
		BaseURL:    "https://api.groq.com/openai/v1",
		APIKey:     apiKey,
		Model:      "whisper-large-v3-turbo",
		Language:   "vi",
		HTTPClient: http.DefaultClient,
	}
}

func (c *GroqSTTClient) Transcribe(ctx context.Context, audioPath string) (STTResult, error) {
	info, err := os.Stat(audioPath)
	if err != nil {
		return STTResult{}, err
	}
	if info.Size() > MaxGroqAudioBytes {
		return STTResult{}, fmt.Errorf("audio file too large (%d bytes > %d)", info.Size(), MaxGroqAudioBytes)
	}

	f, err := os.Open(audioPath)
	if err != nil {
		return STTResult{}, err
	}
	defer f.Close()

	var body bytes.Buffer
	mw := multipart.NewWriter(&body)
	part, err := mw.CreateFormFile("file", filepath.Base(audioPath))
	if err != nil {
		return STTResult{}, err
	}
	if _, err := io.Copy(part, f); err != nil {
		return STTResult{}, err
	}
	_ = mw.WriteField("model", c.Model)
	_ = mw.WriteField("language", c.Language)
	_ = mw.WriteField("response_format", "verbose_json")
	if err := mw.Close(); err != nil {
		return STTResult{}, err
	}

	url := strings.TrimRight(c.BaseURL, "/") + "/audio/transcriptions"
	req, err := http.NewRequestWithContext(ctx, http.MethodPost, url, &body)
	if err != nil {
		return STTResult{}, err
	}
	req.Header.Set("Authorization", "Bearer "+c.APIKey)
	req.Header.Set("Content-Type", mw.FormDataContentType())

	resp, err := c.HTTPClient.Do(req)
	if err != nil {
		return STTResult{}, err
	}
	defer resp.Body.Close()

	raw, err := io.ReadAll(resp.Body)
	if err != nil {
		return STTResult{}, err
	}
	if resp.StatusCode != http.StatusOK {
		return STTResult{}, fmt.Errorf("groq stt status %d: %s", resp.StatusCode, string(raw))
	}

	var parsed struct {
		Text     string `json:"text"`
		Segments []struct {
			Start float64 `json:"start"`
			End   float64 `json:"end"`
			Text  string  `json:"text"`
		} `json:"segments"`
	}
	if err := json.Unmarshal(raw, &parsed); err != nil {
		return STTResult{}, fmt.Errorf("decode stt response: %w", err)
	}
	out := STTResult{Text: strings.TrimSpace(parsed.Text)}
	for _, s := range parsed.Segments {
		out.Segments = append(out.Segments, Segment{
			Start: s.Start,
			End:   s.End,
			Text:  strings.TrimSpace(s.Text),
		})
	}
	return out, nil
}
