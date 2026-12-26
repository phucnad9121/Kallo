// Package usage tính chi phí mỗi lần gọi dịch vụ AI để báo cáo và đặt hạn mức theo doanh nghiệp.
package usage

// Record là lượng dùng của một lần gọi.
type Record struct {
	Step         string  `json:"step"` // transcribe | analyze
	Model        string  `json:"model"`
	AudioSeconds float64 `json:"audio_seconds,omitempty"` // số giây bị tính tiền
	TokensIn     int     `json:"tokens_in,omitempty"`
	TokensOut    int     `json:"tokens_out,omitempty"`
	CostUSD      float64 `json:"cost_usd"`
}

// MinBilledSeconds: mỗi lần chép lời bị tính tối thiểu 10 giây.
const MinBilledSeconds = 10.0

// Prices là bảng giá USD; đổi nhà cung cấp thì ghi đè bằng cấu hình.
type Prices struct {
	AudioHour map[string]float64    // theo giờ âm thanh
	Token     map[string]TokenPrice // theo một triệu token
}

type TokenPrice struct{ In, Out float64 }

// DefaultPrices theo https://console.groq.com/docs/models (đọc ngày 26/12/2026).
func DefaultPrices() Prices {
	return Prices{
		AudioHour: map[string]float64{"whisper-large-v3-turbo": 0.04, "whisper-large-v3": 0.111},
		Token: map[string]TokenPrice{
			"openai/gpt-oss-20b":  {0.17, 0.36},
			"openai/gpt-oss-120b": {0.33, 0.71},
			"qwen/qwen3.8-27b":    {0.80, 4.00},
		},
	}
}

// Transcription ghi một lần chép lời dài seconds giây.
func (p Prices) Transcription(model string, seconds float64) Record {
	if seconds < MinBilledSeconds {
		seconds = MinBilledSeconds
	}
	return Record{Step: "transcribe", Model: model, AudioSeconds: seconds, CostUSD: seconds / 3600 * p.AudioHour[model]}
}

// Analysis ghi một lần gọi LLM.
func (p Prices) Analysis(model string, in, out int) Record {
	t := p.Token[model]
	return Record{Step: "analyze", Model: model, TokensIn: in, TokensOut: out, CostUSD: (float64(in)*t.In + float64(out)*t.Out) / 1e6}
}

// Total cộng chi phí.
func Total(rs []Record) float64 {
	var sum float64
	for _, r := range rs {
		sum += r.CostUSD
	}
	return sum
}
