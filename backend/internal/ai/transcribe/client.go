package transcribe

import (
	"bytes"
	"context"
	"encoding/json"
	"fmt"
	"mime/multipart"
	"net/http"
	"strings"
	"time"

	"github.com/phucnad9121/kallo/backend/internal/ai/provider"
)

// MaxUploadBytes là giới hạn một file của gói miễn phí Groq.
const MaxUploadBytes = 25 << 20

const (
	DefaultBaseURL = "https://api.groq.com/openai/v1"
	DefaultModel   = "whisper-large-v3-turbo"
)

// Client gọi endpoint /audio/transcriptions tương thích OpenAI (Groq, OpenAI, máy chủ Whisper tự dựng).
type Client struct {
	baseURL, apiKey, model string
	HTTP                   *http.Client
}

func NewClient(baseURL, apiKey, model string) *Client {
	// Model tự chạy trên CPU mất cỡ bằng thời lượng âm thanh, mà mỗi lần gửi dài tới MaxChunkSeconds.
	timeout := 15 * time.Minute
	if baseURL == "" || baseURL == DefaultBaseURL {
		baseURL, timeout = DefaultBaseURL, 3*time.Minute
	}
	if model == "" {
		model = DefaultModel
	}
	return &Client{baseURL: strings.TrimRight(baseURL, "/"), apiKey: apiKey, model: model, HTTP: &http.Client{Timeout: timeout}}
}

func (c *Client) Model() string { return c.model }

func (c *Client) Transcribe(ctx context.Context, req Request) (Response, error) {
	if c.apiKey == "" {
		return Response{}, provider.Permanent(fmt.Errorf("speech-to-text api key is not configured"))
	}
	if len(req.Audio) > MaxUploadBytes {
		return Response{}, provider.Permanent(fmt.Errorf("audio is too large: %d bytes, limit %d", len(req.Audio), MaxUploadBytes))
	}
	var body bytes.Buffer
	mw := multipart.NewWriter(&body)
	part, err := mw.CreateFormFile("file", req.Filename)
	if err != nil {
		return Response{}, err
	}
	_, _ = part.Write(req.Audio)
	fields := [][2]string{
		{"model", c.model}, {"response_format", "verbose_json"}, {"temperature", "0"},
		{"timestamp_granularities[]", "segment"}, {"timestamp_granularities[]", "word"},
	}
	if req.Language != "" {
		fields = append(fields, [2]string{"language", req.Language})
	}
	if req.Prompt != "" {
		fields = append(fields, [2]string{"prompt", req.Prompt})
	}
	for _, f := range fields {
		_ = mw.WriteField(f[0], f[1])
	}
	if err := mw.Close(); err != nil {
		return Response{}, err
	}
	hr, err := http.NewRequestWithContext(ctx, http.MethodPost, c.baseURL+"/audio/transcriptions", &body)
	if err != nil {
		return Response{}, err
	}
	hr.Header.Set("Authorization", "Bearer "+c.apiKey)
	hr.Header.Set("Content-Type", mw.FormDataContentType())
	resp, err := c.HTTP.Do(hr)
	if err != nil {
		return Response{}, err
	}
	defer resp.Body.Close()
	raw, err := provider.CheckResponse("speech-to-text", resp)
	if err != nil {
		return Response{}, err
	}
	var out Response
	if err := json.Unmarshal(raw, &out); err != nil {
		return Response{}, fmt.Errorf("decode speech-to-text response: %w", err)
	}
	return out, nil
}
