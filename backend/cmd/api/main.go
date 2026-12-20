package main

import (
	"context"
	"database/sql"
	"errors"
	"log/slog"
	"net/http"
	"os"
	"os/signal"
	"syscall"
	"time"

	_ "github.com/jackc/pgx/v5/stdlib"

	"github.com/phucnad9121/kallo/backend/internal/ai"
	"github.com/phucnad9121/kallo/backend/internal/ami"
	"github.com/phucnad9121/kallo/backend/internal/auth"
	"github.com/phucnad9121/kallo/backend/internal/cdr"
	"github.com/phucnad9121/kallo/backend/internal/config"
	"github.com/phucnad9121/kallo/backend/internal/contracts"
	"github.com/phucnad9121/kallo/backend/internal/db"
	"github.com/phucnad9121/kallo/backend/internal/domain"
	"github.com/phucnad9121/kallo/backend/internal/httpapi"
	"github.com/phucnad9121/kallo/backend/internal/provisioning"
	"github.com/phucnad9121/kallo/backend/internal/realtime"
	"github.com/phucnad9121/kallo/backend/internal/repository"
)

func main() {
	cfg := config.Load()
	logger := slog.New(slog.NewJSONHandler(os.Stdout, nil))
	// Không cho chạy với bí mật trống hoặc mật khẩu dev: báo lỗi rõ và dừng ngay.
	if err := cfg.Validate(); err != nil {
		logger.Error("cấu hình bí mật không an toàn, dừng khởi động", "error", err.Error())
		os.Exit(1)
	}
	ctx, stop := signal.NotifyContext(context.Background(), os.Interrupt, syscall.SIGTERM)
	defer stop()

	// 1. Khởi tạo kho lưu trữ (PostgreSQL thật nếu có DATABASE_URL, dự phòng MemoryStore)
	var (
		store    repository.Store = repository.NewMemoryStore()
		insStore ai.InsightStore  = ai.NewMemoryInsightStore()
		sqlDB    *sql.DB
	)
	if cfg.DatabaseURL != "" {
		var err error
		sqlDB, err = sql.Open("pgx", cfg.DatabaseURL)
		if err != nil {
			logger.Error("open postgres failed", "error", err)
			os.Exit(1)
		}
		defer sqlDB.Close()
		if err := sqlDB.PingContext(ctx); err != nil {
			logger.Error("ping postgres failed", "error", err)
			os.Exit(1)
		}
		if err := db.RunMigrations(ctx, sqlDB, cfg.MigrationsDir); err != nil {
			logger.Error("run migrations failed", "error", err)
			os.Exit(1)
		}
		pg := repository.NewPostgresStore(sqlDB)
		store = pg
		insStore = pg
		logger.Info("postgres connected and migrated")
	}

	// Seed tài khoản admin mặc định (băm bcrypt) để đăng nhập ngay khi khởi động
	if hash, err := auth.HashPassword(cfg.AdminPassword); err == nil {
		_ = store.SaveUser(domain.User{
			ID:           "user-admin",
			TenantID:     "default",
			Email:        cfg.AdminEmail,
			PasswordHash: hash,
			Role:         "admin",
		})
	}

	// 2. Realtime Hub + Redis Presence + AI Worker
	hub := realtime.NewHub()
	bridge := realtime.NewEventBridge(hub)
	kv := &realtime.RedisKV{Addr: cfg.RedisAddr, Password: cfg.RedisPassword}
	presence := realtime.NewPresenceService(kv, bridge, 30*time.Second)

	sttClient := ai.NewGroqSTTClient(cfg.GroqAPIKey)
	llmClient := ai.NewLLMClient(cfg.LLMBaseURL, cfg.LLMAPIKey, cfg.LLMModel)
	aiWorker := ai.NewWorker(insStore, ai.NewPipelineHandler(sttClient, llmClient))
	aiWorker.SetNotifier(bridge)

	// Vòng lặp quét agent hết hạn TTL và xử lý hàng đợi AI ở nền
	go func() {
		sweepTicker := time.NewTicker(10 * time.Second)
		aiTicker := time.NewTicker(500 * time.Millisecond)
		defer sweepTicker.Stop()
		defer aiTicker.Stop()
		for {
			select {
			case <-ctx.Done():
				return
			case <-sweepTicker.C:
				presence.SweepExpired(ctx)
			case <-aiTicker.C:
				aiWorker.ProcessNext(ctx)
			}
		}
	}()

	// 3. Kết nối AMI thật tới Asterisk (nếu có AMIAddr)
	var amiCtrl *ami.Controller
	if cfg.AMIAddr != "" && cfg.AMISecret != "" {
		amiClient := ami.NewClient(ami.ClientConfig{
			Addr:     cfg.AMIAddr,
			Username: cfg.AMIUser,
			Secret:   cfg.AMISecret,
			OnConnected: func(cctx context.Context, c *ami.Client) {
				logger.Info("ami connected, requesting channel reconciliation")
				_, _ = c.SendAction(cctx, map[string]string{"Action": "CoreShowChannels"})
			},
		})
		if err := amiClient.Start(ctx); err != nil {
			logger.Warn("ami initial connect failed (continuing without live AMI)", "error", err)
		} else {
			defer amiClient.Close()
			amiCtrl = ami.NewController(amiClient)
			tracker := ami.NewCallTracker()
			ingestor := cdr.NewIngestor(store)
			go func() {
				for {
					select {
					case <-ctx.Done():
						return
					case ev := <-amiClient.Events():
						for _, de := range tracker.Handle(ev) {
							if de.Type == "call.ended" {
								ended := de.Payload.(contracts.CallEnded)
								_ = ami.AttachRecording(cfg.RecordingsDir, &ended)
								de.Payload = ended
								_, _ = ingestor.SaveFromCallEnded("default", ended)
								_, _ = aiWorker.EnqueueFromCallEnded("default", ended)
							}
							_ = bridge.PublishDomainEvent("default", de)
						}
						if p, ok := ami.ParseAgentPresence(ev); ok {
							_ = presence.SetStatus(ctx, "default", p)
						}
					}
				}
			}()
		}
	}

	// 4. Dựng HTTP API + WebSocket Server với đầy đủ dependency thật
	opts := []httpapi.Option{
		httpapi.WithStore(store),
		httpapi.WithTokenManager(auth.NewTokenManager(cfg.JWTSecret)),
		httpapi.WithHub(hub),
		httpapi.WithPresence(presence),
		httpapi.WithAI(aiWorker, insStore),
		httpapi.WithProvisioner(&provisioning.PJSIPProvisioner{
			OutPath:  cfg.PJSIPGeneratedOut,
			Reloader: amiCtrl,
		}),
	}
	if amiCtrl != nil {
		opts = append(
			opts,
			httpapi.WithQueueSyncer(amiCtrl),
			httpapi.WithQueuePauser(amiCtrl),
			httpapi.WithBlacklistSyncer(amiCtrl),
			httpapi.WithSpyController(amiCtrl),
			httpapi.WithVoiceTokens(cfg.VoiceWSURL, cfg.VoiceTokenTTL, amiCtrl),
		)
		// Token của lần chạy trước không còn được theo dõi để thu hồi: xóa hết, trình duyệt sẽ xin lại.
		if err := amiCtrl.DBDelTree(ctx, "kallo/auth"); err != nil {
			logger.Warn("revoke old voice tokens failed", "error", err)
		}
	}

	apiSrv := httpapi.NewServer(logger, opts...)
	go apiSrv.RunVoiceTokenRevoker(ctx)
	httpSrv := &http.Server{
		Addr:              cfg.HTTPAddr,
		Handler:           apiSrv,
		ReadHeaderTimeout: 10 * time.Second,
	}

	go func() {
		<-ctx.Done()
		logger.Info("shutting down http server gracefully")
		shutCtx, cancel := context.WithTimeout(context.Background(), 5*time.Second)
		defer cancel()
		_ = httpSrv.Shutdown(shutCtx)
	}()

	logger.Info("kallo api listening", "addr", cfg.HTTPAddr)
	if err := httpSrv.ListenAndServe(); err != nil && !errors.Is(err, http.ErrServerClosed) {
		logger.Error("server exited", "error", err)
		os.Exit(1)
	}
}
