// Package worker lắp ráp bộ xử lý AI từ cấu hình. Tiến trình ai-worker dùng gói này; backend chỉ tự chạy nó
// khi dev không có Postgres.
package worker

import (
	"fmt"
	"log/slog"
	"os"
	"time"

	"github.com/phucnad9121/kallo/backend/internal/ai/analyze"
	"github.com/phucnad9121/kallo/backend/internal/ai/jobs"
	"github.com/phucnad9121/kallo/backend/internal/ai/pipeline"
	"github.com/phucnad9121/kallo/backend/internal/ai/store"
	"github.com/phucnad9121/kallo/backend/internal/ai/transcribe"
	"github.com/phucnad9121/kallo/backend/internal/ai/usage"
	"github.com/phucnad9121/kallo/backend/internal/config"
)

// New trả Runner sẵn sàng chạy Loop.
func New(cfg config.Config, st store.Store, privacy pipeline.PrivacySource, logger *slog.Logger) *jobs.Runner {
	prices := usage.DefaultPrices()
	stt := transcribe.NewClient(cfg.STTBaseURL, cfg.STTAPIKey, cfg.STTModel)
	llm := analyze.NewClient(cfg.LLMBaseURL, cfg.LLMAPIKey, cfg.LLMModel)
	// Giá khai báo trong cấu hình thắng bảng giá có sẵn, dùng khi đổi nhà cung cấp.
	if cfg.STTPriceHour > 0 {
		prices.AudioHour[stt.Model()] = cfg.STTPriceHour
	}
	if cfg.LLMPriceIn > 0 || cfg.LLMPriceOut > 0 {
		prices.Token[llm.Model()] = usage.TokenPrice{In: cfg.LLMPriceIn, Out: cfg.LLMPriceOut}
	}
	if _, ok := prices.AudioHour[stt.Model()]; !ok {
		logger.Warn("no price for the speech-to-text model, its cost is counted as zero", "model", stt.Model())
	}
	if _, ok := prices.Token[llm.Model()]; !ok {
		logger.Warn("no price for the language model, its cost is counted as zero", "model", llm.Model())
	}
	now := func() time.Time { return time.Now().UTC() }
	p := pipeline.Pipeline{Store: st, Privacy: privacy, STT: stt, Prices: prices, Now: now, Analyzer: analyze.Analyzer{LLM: llm, Prices: prices}}
	host, _ := os.Hostname()
	return &jobs.Runner{
		Store: st, Run: p.Run, Name: fmt.Sprintf("%s-%d", host, os.Getpid()), Concurrency: cfg.AIConcurrency,
		Lease: 2 * time.Minute, Timeout: 20 * time.Minute, Poll: time.Second, Logger: logger, Now: now,
	}
}
