package analyze

import (
	"bytes"
	"context"
	"encoding/json"
	"errors"
	"fmt"
	"net/http"
	"strings"
	"time"

	"github.com/phucnad9121/kallo/backend/internal/ai/provider"
)

const (
	DefaultBaseURL = "https://api.groq.com/openai/v1"
	DefaultModel   = "openai/gpt-oss-20b"
)

// Prompt là một lần hỏi LLM; Schema ràng buộc JSON trả về.
type Prompt struct {
	System, User string
	Schema       map[string]any
}

type Completion struct {
	Content             string
	TokensIn, TokensOut int
}

// LanguageModel là LLM; thay nhà cung cấp bằng cách cài đặt interface này.
type LanguageModel interface {
	Complete(ctx context.Context, p Prompt) (Completion, error)
	Model() string
}

// Client gọi endpoint /chat/completions tương thích OpenAI.
type Client struct {
	baseURL, apiKey, model string
	HTTP                   *http.Client
}

func NewClient(baseURL, apiKey, model string) *Client {
	if baseURL == "" {
		baseURL = DefaultBaseURL
	}
	if model == "" {
		model = DefaultModel
	}
	return &Client{baseURL: strings.TrimRight(baseURL, "/"), apiKey: apiKey, model: model, HTTP: &http.Client{Timeout: 3 * time.Minute}}
}

func (c *Client) Model() string { return c.model }

// strictSchema: các model này bảo đảm JSON đúng schema; model khác chỉ có chế độ JSON thường nên schema
// được chép vào lời nhắc.
func (c *Client) strictSchema() bool {
	return strings.Contains(c.model, "gpt-oss-20b") || strings.Contains(c.model, "gpt-oss-120b") ||
		strings.HasPrefix(c.model, "qwen/qwen3.8") || strings.HasPrefix(c.model, "gpt-4o") || strings.HasPrefix(c.model, "gpt-5")
}

func (c *Client) Complete(ctx context.Context, p Prompt) (Completion, error) {
	if c.apiKey == "" {
		return Completion{}, provider.Permanent(errors.New("language model api key is not configured"))
	}
	payload := map[string]any{"model": c.model}
	if c.strictSchema() {
		payload["response_format"] = map[string]any{"type": "json_schema", "json_schema": map[string]any{
			"name": "call_analysis", "strict": true, "schema": p.Schema,
		}}
	} else {
		raw, _ := json.Marshal(p.Schema)
		p.System += "\n\nReturn one JSON object that matches this JSON Schema:\n" + string(raw)
		payload["response_format"] = map[string]string{"type": "json_object"}
	}
	if strings.Contains(c.model, "gpt-oss") || strings.HasPrefix(c.model, "qwen/qwen3.8") {
		payload["reasoning_effort"] = "low"
	}
	if !strings.HasPrefix(c.model, "gpt-5") { // dòng gpt-5 không nhận temperature
		payload["temperature"] = 0.1
	}
	payload["messages"] = []map[string]string{{"role": "system", "content": p.System}, {"role": "user", "content": p.User}}
	body, err := json.Marshal(payload)
	if err != nil {
		return Completion{}, err
	}
	req, err := http.NewRequestWithContext(ctx, http.MethodPost, c.baseURL+"/chat/completions", bytes.NewReader(body))
	if err != nil {
		return Completion{}, err
	}
	req.Header.Set("Authorization", "Bearer "+c.apiKey)
	req.Header.Set("Content-Type", "application/json")
	resp, err := c.HTTP.Do(req)
	if err != nil {
		return Completion{}, err
	}
	defer resp.Body.Close()
	raw, err := provider.CheckResponse("language-model", resp)
	if err != nil {
		var a *provider.APIError
		// Model sinh JSON sai schema được báo bằng 400: thử lại thường qua được, không phải lỗi vĩnh viễn.
		if errors.As(err, &a) && a.Status == http.StatusBadRequest && strings.Contains(a.Message, "json_validate_failed") {
			return Completion{}, fmt.Errorf("%w: %s", errBadJSON, a.Message)
		}
		return Completion{}, err
	}
	var parsed struct {
		Choices []struct {
			Message struct {
				Content string `json:"content"`
			} `json:"message"`
		} `json:"choices"`
		Usage struct {
			In  int `json:"prompt_tokens"`
			Out int `json:"completion_tokens"`
		} `json:"usage"`
	}
	if err := json.Unmarshal(raw, &parsed); err != nil || len(parsed.Choices) == 0 {
		return Completion{}, errors.New("language model returned no choices")
	}
	return Completion{parsed.Choices[0].Message.Content, parsed.Usage.In, parsed.Usage.Out}, nil
}

var errBadJSON = errors.New("language model returned invalid json")
