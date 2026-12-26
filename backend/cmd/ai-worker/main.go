// Tiến trình ai-worker: chép lời và phân tích cuộc gọi ở nền, tách khỏi backend để AI chậm hay hỏng không
// ảnh hưởng tới gọi điện. Chạy nhiều bản cùng lúc được, mỗi việc chỉ một bản nhận.
package main

import (
	"context"
	"database/sql"
	"log/slog"
	"os"
	"os/signal"
	"syscall"
	"time"

	_ "github.com/jackc/pgx/v5/stdlib"

	"github.com/phucnad9121/kallo/backend/internal/ai/store"
	"github.com/phucnad9121/kallo/backend/internal/ai/worker"
	"github.com/phucnad9121/kallo/backend/internal/config"
	"github.com/phucnad9121/kallo/backend/internal/repository"
)

func main() {
	cfg := config.Load()
	logger := slog.New(slog.NewJSONHandler(os.Stdout, nil)).With("service", "ai-worker")
	ctx, stop := signal.NotifyContext(context.Background(), os.Interrupt, syscall.SIGTERM)
	defer stop()
	if cfg.DatabaseURL == "" {
		logger.Error("DATABASE_URL is required")
		os.Exit(1)
	}
	db, err := sql.Open("pgx", cfg.DatabaseURL)
	if err != nil {
		logger.Error("open postgres failed", "error", err)
		os.Exit(1)
	}
	defer db.Close()
	db.SetMaxOpenConns(cfg.AIConcurrency*2 + 2)

	alive := func() { _ = os.WriteFile(cfg.AIAliveFile, []byte(time.Now().UTC().Format(time.RFC3339)), 0o600) }
	// Backend tạo bảng khi khởi động; worker lên trước thì đợi.
	for {
		var ready bool
		if err := db.QueryRowContext(ctx, `SELECT to_regclass('ai_usage') IS NOT NULL`).Scan(&ready); err == nil && ready {
			break
		}
		alive()
		logger.Info("waiting for the ai tables")
		select {
		case <-ctx.Done():
			return
		case <-time.After(3 * time.Second):
		}
	}
	if cfg.STTAPIKey == "" || cfg.LLMAPIKey == "" {
		logger.Warn("ai api key is missing, analyses will fail until it is configured")
	}
	r := worker.New(cfg, store.Postgres{DB: db}, repository.NewPostgresStore(db), logger)
	r.Alive = alive
	logger.Info("ai worker started", "concurrency", cfg.AIConcurrency, "stt_model", cfg.STTModel, "llm_model", cfg.LLMModel)
	r.Loop(ctx)
	logger.Info("ai worker stopped")
}
