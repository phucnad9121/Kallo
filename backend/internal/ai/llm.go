package ai

import (
	"bytes"
	"context"
	"encoding/json"
	"errors"
	"fmt"
	"io"
	"net/http"
	"strings"
)

const analysisSystemPrompt = `Bạn là chuyên gia QA tổng đài. Phân tích hội thoại và CHỈ trả về JSON hợp lệ bằng tiếng Việt (không markdown).
Chấm điểm agent_score theo thang 0-10 (8-10: lịch sự, giải quyết tốt; 5-7: đạt cơ bản; 0-4: thái độ kém hoặc không hỗ trợ).
Schema bắt buộc:
{
  "summary": "tóm tắt ngắn gọn 1-2 câu bằng tiếng Việt",
  "customer_intent": "mục đích chính của khách hàng",
  "sentiment": "positive | neutral | negative",
  "topics": ["chủ đề 1"],
  "action_items": ["việc cần làm tiếp theo"],
  "agent_score": 8.5,
  "agent_feedback": "nhận xét ngắn bằng tiếng Việt cho tổng đài viên"
}`

type AnalysisResult struct {
	Summary        string   `json:"summary"`
	CustomerIntent string   `json:"customer_intent"`
	Sentiment      string   `json:"sentiment"`
	Topics         []string `json:"topics"`
	ActionItems    []string `json:"action_items"`
	AgentScore     float64  `json:"agent_score"`
	AgentFeedback  string   `json:"agent_feedback"`
}

// Validate kiểm tra JSON trả về từ LLM có khớp schema yêu cầu hay không.
func (a AnalysisResult) Validate() error {
	if strings.TrimSpace(a.Summary) == "" {
		return errors.New("missing summary")
	}
	switch a.Sentiment {
	case "positive", "neutral", "negative":
	default:
		return fmt.Errorf("invalid sentiment: %q", a.Sentiment)
	}
	if a.AgentScore < 0 || a.AgentScore > 10 {
		return fmt.Errorf("agent_score out of range: %v", a.AgentScore)
	}
	return nil
}

// LLMClient gọi endpoint Chat Completions tương thích OpenAI (Groq, Gemini, OpenAI).
type LLMClient struct {
	BaseURL    string
	APIKey     string
	Model      string
	HTTPClient *http.Client
}

func NewLLMClient(baseURL, apiKey, model string) *LLMClient {
	if baseURL == "" {
		baseURL = "https://api.groq.com/openai/v1"
	}
	if model == "" {
		model = "openai/gpt-oss-20b"
	}
	return &LLMClient{
		BaseURL:    baseURL,
		APIKey:     apiKey,
		Model:      model,
		HTTPClient: http.DefaultClient,
	}
}

// AnalyzeTranscript phân tích transcript thành AnalysisResult; nếu JSON sai sẽ tự thử lại 1 lần.
func (c *LLMClient) AnalyzeTranscript(ctx context.Context, transcript string) (AnalysisResult, error) {
	var lastErr error
	for attempt := 0; attempt < 2; attempt++ {
		content, err := c.callChat(ctx, transcript)
		if err != nil {
			lastErr = err
			continue
		}
		clean := stripCodeFence(content)
		var res AnalysisResult
		if err := json.Unmarshal([]byte(clean), &res); err != nil {
			lastErr = fmt.Errorf("invalid json from llm: %w", err)
			continue
		}
		if err := res.Validate(); err != nil {
			lastErr = fmt.Errorf("schema validation failed: %w", err)
			continue
		}
		return res, nil
	}
	return AnalysisResult{}, lastErr
}

func (c *LLMClient) callChat(ctx context.Context, transcript string) (string, error) {
	payload := map[string]any{
		"model":           c.Model,
		"temperature":     0.1,
		"response_format": map[string]string{"type": "json_object"},
		"messages": []map[string]string{
			{"role": "system", "content": analysisSystemPrompt},
			{"role": "user", "content": transcript},
		},
	}
	body, err := json.Marshal(payload)
	if err != nil {
		return "", err
	}
	url := strings.TrimRight(c.BaseURL, "/") + "/chat/completions"
	req, err := http.NewRequestWithContext(ctx, http.MethodPost, url, bytes.NewReader(body))
	if err != nil {
		return "", err
	}
	req.Header.Set("Authorization", "Bearer "+c.APIKey)
	req.Header.Set("Content-Type", "application/json")

	resp, err := c.HTTPClient.Do(req)
	if err != nil {
		return "", err
	}
	defer resp.Body.Close()

	raw, err := io.ReadAll(resp.Body)
	if err != nil {
		return "", err
	}
	if resp.StatusCode != http.StatusOK {
		return "", fmt.Errorf("llm status %d: %s", resp.StatusCode, string(raw))
	}

	var parsed struct {
		Choices []struct {
			Message struct {
				Content string `json:"content"`
			} `json:"message"`
		} `json:"choices"`
	}
	if err := json.Unmarshal(raw, &parsed); err != nil || len(parsed.Choices) == 0 {
		return "", errors.New("empty choices from llm")
	}
	return parsed.Choices[0].Message.Content, nil
}

func stripCodeFence(s string) string {
	s = strings.TrimSpace(s)
	s = strings.TrimPrefix(s, "```json")
	s = strings.TrimPrefix(s, "```")
	s = strings.TrimSuffix(s, "```")
	return strings.TrimSpace(s)
}
