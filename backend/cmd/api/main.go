package main

import (
	"context"
	"crypto/hmac"
	"crypto/sha256"
	"database/sql"
	"errors"
	"log/slog"
	"net/http"
	"os"
	"os/signal"
	"path/filepath"
	"strings"
	"sync/atomic"
	"syscall"
	"time"

	_ "github.com/jackc/pgx/v5/stdlib"

	"github.com/phucnad9121/kallo/backend/internal/ai/model"
	"github.com/phucnad9121/kallo/backend/internal/ai/service"
	aistore "github.com/phucnad9121/kallo/backend/internal/ai/store"
	aiworker "github.com/phucnad9121/kallo/backend/internal/ai/worker"
	"github.com/phucnad9121/kallo/backend/internal/ami"
	"github.com/phucnad9121/kallo/backend/internal/auth"
	"github.com/phucnad9121/kallo/backend/internal/campaign"
	"github.com/phucnad9121/kallo/backend/internal/cdr"
	"github.com/phucnad9121/kallo/backend/internal/config"
	"github.com/phucnad9121/kallo/backend/internal/contracts"
	"github.com/phucnad9121/kallo/backend/internal/db"
	"github.com/phucnad9121/kallo/backend/internal/domain"
	"github.com/phucnad9121/kallo/backend/internal/httpapi"
	"github.com/phucnad9121/kallo/backend/internal/monitor"
	"github.com/phucnad9121/kallo/backend/internal/provisioning"
	"github.com/phucnad9121/kallo/backend/internal/realtime"
	"github.com/phucnad9121/kallo/backend/internal/repository"
	"github.com/phucnad9121/kallo/backend/internal/tenancy"
	"github.com/phucnad9121/kallo/backend/internal/video"
	"github.com/phucnad9121/kallo/backend/internal/webhook"
)

func main() {
	cfg := config.Load()
	logger := slog.New(slog.NewJSONHandler(os.Stdout, nil))
	tenancy.SetDomainSuffix(cfg.SIPDomainSuffix)
	// Không cho chạy với bí mật trống hoặc mật khẩu dev: báo lỗi rõ và dừng ngay.
	if err := cfg.Validate(); err != nil {
		logger.Error("cấu hình bí mật không an toàn, dừng khởi động", "error", err.Error())
		os.Exit(1)
	}
	ctx, stop := signal.NotifyContext(context.Background(), os.Interrupt, syscall.SIGTERM)
	defer stop()

	// 1. Khởi tạo kho lưu trữ (PostgreSQL thật nếu có DATABASE_URL, dự phòng MemoryStore)
	var (
		store    repository.Store            = repository.NewMemoryStore()
		integ    repository.IntegrationStore = repository.NewMemoryIntegrationStore()
		aiStore  aistore.Store               = aistore.NewMemory()
		tenants  repository.TenantStore      = repository.NewMemoryTenantStore()
		pbxCfg   repository.PBXConfigStore   = repository.NewMemoryPBXConfigStore()
		blockDB  repository.BlacklistStore   // nil khi không có Postgres: chỉ giữ trong bộ nhớ
		campDB   campaign.Store              = campaign.NewMemoryStore()
		privacy  repository.PrivacyStore     = repository.NewMemoryPrivacyStore()
		videoDB  video.Store                 = video.NewMemoryStore()
		custDB   repository.CustomerStore    = repository.NewMemoryCustomerStore()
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
		aiStore = aistore.Postgres{DB: sqlDB}
		integ = pg
		tenants = pg
		pbxCfg = pg
		blockDB = pg
		custDB = pg
		privacy = pg
		campDB = campaign.PGStore{DB: sqlDB}
		videoDB = video.PGStore{DB: sqlDB}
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

	// 2. Realtime Hub + Redis Presence + Kallo AI
	hub := realtime.NewHub()
	bridge := realtime.NewEventBridge(hub)
	kv := &realtime.RedisKV{Addr: cfg.RedisAddr, Password: cfg.RedisPassword}
	presence := realtime.NewPresenceService(kv, bridge, 30*time.Second)

	aiSvc := &service.Service{
		Store: aiStore, Privacy: privacy, RecordingsDir: cfg.RecordingsDir, UploadsDir: cfg.AIUploadsDir, Logger: logger,
		AgentName: func(tenantID, agentID string) string {
			for _, a := range store.ListAgents(tenantID) {
				if agentID != "" && (a.Extension == agentID || a.ID == agentID) {
					return a.Name
				}
			}
			return ""
		},
	}
	// Webhook gửi sang CRM: call.ended (kèm CDR + URL ghi âm) và call.ai_done (kết quả AI).
	dispatcher := webhook.NewDispatcher(integ, logger)
	if sqlDB != nil {
		// Lần gửi webhook chưa xong của lần chạy trước được nạp lại và thử tiếp.
		if n, err := dispatcher.UseStore(webhook.PGDeliveryStore{DB: sqlDB}); err != nil {
			logger.Warn("load webhook deliveries failed", "error", err)
		} else {
			logger.Info("webhook deliveries loaded", "pending", n)
		}
	}
	go dispatcher.Run(ctx)
	var onAMIUp atomic.Value  // func(context.Context), gán sau khi dựng API: đẩy lại dữ liệu AstDB khi AMI nối lại
	var dialer atomic.Pointer[campaign.Dialer] // chiến dịch gọi ra, gán sau khi dựng API
	var callView atomic.Value // func(domain.CallLog) httpapi.CallView, gán sau khi dựng API
	go aiSvc.Watch(ctx, func(tenantID string, res model.Result) { publishAIDone(bridge, dispatcher, store, tenantID, res) })
	if sqlDB == nil {
		// Không có Postgres thì không có hàng đợi chung với ai-worker: chạy ngay trong backend (chỉ khi dev).
		go aiworker.New(cfg, aiStore, privacy, logger).Loop(ctx)
	}

	go runPeriodic(ctx, 10*time.Second, func(ctx context.Context) { presence.SweepExpired(ctx) })

	// 3. Kết nối AMI thật tới Asterisk (nếu có AMIAddr)
	var amiCtrl *ami.Controller
	if cfg.AMIAddr != "" && cfg.AMISecret != "" {
		amiClient := ami.NewClient(ami.ClientConfig{
			Addr:     cfg.AMIAddr,
			Username: cfg.AMIUser,
			Secret:   cfg.AMISecret,
			OnConnected: func(cctx context.Context, c *ami.Client) {
				logger.Info("ami connected, requesting channel reconciliation")
				reconcile := func() {
					probe, cancel := context.WithTimeout(cctx, 5*time.Second)
					defer cancel()
					if err := c.RequestChannelSnapshot(probe); err != nil {
						logger.Warn("ami channel snapshot failed", "error", err)
					}
					_, _ = c.SendAction(probe, map[string]string{"Action": "PJSIPShowEndpoints"})
				}
				reconcile()
				if sync, ok := onAMIUp.Load().(func(context.Context)); ok {
					sync(cctx)
				}
				runPeriodic(cctx, 15*time.Second, func(context.Context) { reconcile() })
			},
		})
		if err := amiClient.Start(ctx); err != nil {
			logger.Warn("ami initial connect failed (retrying in background)", "error", err)
		}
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
					if ev["Event"] == "UserEvent" && ev["UserEvent"] == "KalloCallTrace" {
						logger.Info("voice call correlation", "tenant_id", ev["Tenant"], "sip_call_id", ev["SipCallId"], "linked_id", ev["Linkedid"], "unique_id", ev["Uniqueid"])
					}
					if d := dialer.Load(); d != nil && ev["Event"] == "UserEvent" && ev["UserEvent"] == "KalloCampaign" {
						if ev["Stage"] == "agent" {
							d.OnAgentAnswered(ev["Linkedid"])
						} else {
							d.OnCustomerResult(ev["Linkedid"], ev["DialStatus"], ev["AnsweredTime"])
						}
					}
					for _, de := range tracker.Handle(ev) {
						if de.Type == "call.ended" {
							ended := de.Payload.(contracts.CallEnded)
							if d := dialer.Load(); d != nil && !d.OnCallEnded(&ended) {
								// Nhân viên không nhấc máy: khách chưa được gọi, không tạo CDR.
								_ = bridge.PublishDomainEvent(de.TenantID, de)
								continue
							}
							_ = ami.AttachRecording(cfg.RecordingsDir, &ended)
							de.Payload = ended
							_, saveErr := ingestor.SaveFromCallEnded(de.TenantID, ended)
							logger.Info("voice call cdr", "tenant_id", de.TenantID, "linked_id", ended.LinkedId, "cdr_id", "call-"+ended.LinkedId, "stored", saveErr == nil)
							if cl, err := store.GetCallLogByLinkedID(de.TenantID, ended.LinkedId); err == nil {
								if _, err := aiSvc.CallEnded(cl); err != nil {
									logger.Error("queue ai analysis failed", "call_id", cl.ID, "error", err)
								}
								if view, ok := callView.Load().(func(domain.CallLog) httpapi.CallView); ok {
									dispatcher.Publish(de.TenantID, webhook.EventCallEnded, view(cl))
								}
							}
						}
						_ = bridge.PublishDomainEvent(de.TenantID, de)
					}
					if p, ok := ami.ParseAgentPresence(ev); ok {
						_ = presence.SetStatus(ctx, ami.PresenceTenant(ev), p)
					}
				}
			}
		}()
	}

	// 4. Dựng HTTP API + WebSocket Server với đầy đủ dependency thật
	checks := map[string]func(context.Context) error{
		"postgres": func(ctx context.Context) error {
			if sqlDB == nil {
				return errors.New("postgres not configured")
			}
			return sqlDB.PingContext(ctx)
		},
		"redis": kv.Ping,
		"asterisk_ami": func(ctx context.Context) error {
			if amiCtrl == nil {
				return errors.New("ami not configured")
			}
			return amiCtrl.Ping(ctx)
		},
		"asterisk_ws": listenerProbe(cfg.AsteriskWSAddr),
	}
	if len(cfg.TURNURLs) > 0 {
		checks["turn_listener"] = listenerProbe(cfg.TURNHealthAddr)
	}
	opts := []httpapi.Option{
		httpapi.WithReadiness(checks),
		httpapi.WithStore(store),
		httpapi.WithCORSOrigin(cfg.CORSOrigin),
		httpapi.WithTokenManager(auth.NewTokenManager(cfg.JWTSecret)),
		httpapi.WithHub(hub),
		httpapi.WithPresence(presence),
		httpapi.WithAI(aiSvc),
		httpapi.WithIntegration(integ, dispatcher, recordingSignKey(cfg.JWTSecret), cfg.PublicBaseURL, cfg.RecordingURLTTL, cfg.WebhookAllowHTTP),
		httpapi.WithProvisioner(&provisioning.PJSIPProvisioner{
			OutPath:  cfg.PJSIPGeneratedOut,
			Reloader: amiCtrl,
		}),
		// queues.conf phụ đặt cạnh file máy nhánh (cùng volume pjsip_generated).
		httpapi.WithPBXConfigStore(pbxCfg),
		httpapi.WithBlacklistStore(blockDB),
		httpapi.WithCustomers(custDB),
		httpapi.WithPrivacyStore(privacy),
		httpapi.WithCampaigns(campDB),
		httpapi.WithGreetingsDir(cfg.GreetingsDir),
		httpapi.WithTenants(tenants, &provisioning.QueueProvisioner{
			OutPath:  filepath.Join(filepath.Dir(cfg.PJSIPGeneratedOut), "queues.conf"),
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
			httpapi.WithAstDB(amiCtrl),
			httpapi.WithIceServers(iceServers(cfg)),
		)
		// Token của lần chạy trước không còn được theo dõi để thu hồi: xóa hết, trình duyệt sẽ xin lại.
		if err := amiCtrl.DBDelTree(ctx, "kallo/auth"); err != nil {
			logger.Warn("revoke old voice tokens failed", "error", err)
		}
	}

	// Gọi video: LiveKit hỏng không ảnh hưởng phần thoại nên không nằm trong /ready.
	if cfg.VideoEnabled() {
		videoSvc := &video.Service{
			Store: videoDB, Rooms: video.NewLiveKit(cfg.LiveKitURL, cfg.LiveKitKey, cfg.LiveKitSecret),
			PublicURL: cfg.LiveKitPublicURL, LinkBase: cfg.VideoLinkBase, MaxActive: cfg.VideoMaxActive,
			Logger: logger, Now: time.Now,
		}
		opts = append(opts, httpapi.WithVideo(videoSvc))
		go runPeriodic(ctx, video.SweepInterval, videoSvc.Sweep)
	}

	// Giám sát nền: báo ngay khi Asterisk/AMI/Postgres/Redis mất kết nối và khi hồi phục.
	go (&monitor.Monitor{
		Checks: checks, Interval: cfg.HealthInterval, FailThreshold: 2,
		Notifiers: alertNotifiers(cfg), Logger: logger,
	}).Run(ctx)

	apiSrv := httpapi.NewServer(logger, opts...)
	// Trunk/DID/định tuyến đã lưu: nạp lại và đẩy khóa did/didroute vào AstDB.
	if n, err := apiSrv.LoadTelecom(ctx); err != nil {
		logger.Warn("load pbx config failed", "error", err)
	} else {
		logger.Info("pbx config loaded", "dids_synced", n)
	}
	callView.Store(apiSrv.CallView)
	if n, err := apiSrv.LoadBlacklist(); err != nil {
		// Chạy tiếp với danh sách rỗng sẽ cho số bị chặn gọi vào mà không ai biết: dừng để khởi động lại.
		logger.Error("load blacklist failed", "error", err)
		os.Exit(1)
	} else {
		logger.Info("blacklist loaded", "count", n)
	}
	syncAstDB := func(ctx context.Context) {
		sctx, cancel := context.WithTimeout(ctx, 30*time.Second)
		defer cancel()
		if err := apiSrv.SyncBlacklist(sctx); err != nil {
			logger.Warn("sync blacklist to astdb failed", "error", err)
		}
		if err := apiSrv.SyncPrivacy(sctx); err != nil {
			logger.Warn("sync privacy to astdb failed", "error", err)
		}
	}
	onAMIUp.Store(syncAstDB)
	go syncAstDB(ctx)
	if amiCtrl != nil {
		// AstDB mất khi container Asterisk được tạo lại: đẩy lại thời gian đổ chuông.
		logger.Info("ring timeouts synced to astdb", "count", apiSrv.SyncRingTimeouts(ctx))
		// Sinh lại endpoint của mọi tenant theo quy ước tên hiện tại (sau nâng cấp tên cũ "101"
		// thành "101@<tenant>.<suffix>").
		if err := apiSrv.ReprovisionAll(ctx); err != nil {
			logger.Warn("reprovision pjsip failed", "error", err)
		}
		if err := apiSrv.SyncQueues(ctx); err != nil {
			logger.Warn("sync queues failed", "error", err)
		}
	}
	go apiSrv.RunVoiceTokenRevoker(ctx)
	if amiCtrl != nil {
		d := &campaign.Dialer{
			Store: campDB, Orig: amiCtrl, Logger: logger,
			State: apiSrv.CampaignAgentState, Blocked: apiSrv.NumberBlocked,
		}
		dialer.Store(d)
		go runPeriodic(ctx, 2*time.Second, d.Tick)
	}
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

// iceServers dựng STUN/TURN trả cho trình duyệt: STUN không cần mật khẩu, TURN dùng TURN_USER/TURN_PASSWORD.
func iceServers(cfg config.Config) []httpapi.IceServer {
	var out []httpapi.IceServer
	for _, u := range cfg.TURNURLs {
		if strings.HasPrefix(u, "stun:") {
			out = append(out, httpapi.IceServer{URLs: []string{u}})
		} else {
			out = append(out, httpapi.IceServer{URLs: []string{u}, Username: cfg.TURNUser, Credential: cfg.TURNPassword})
		}
	}
	return out
}

// recordingSignKey tách khóa ký URL ghi âm khỏi JWT_SECRET (cùng gốc, khác mục đích).
func recordingSignKey(jwtSecret string) []byte {
	mac := hmac.New(sha256.New, []byte(jwtSecret))
	mac.Write([]byte("kallo-recording-url-v1"))
	return mac.Sum(nil)
}

// publishAIDone phát call.ai_done ra WebSocket và webhook. Thân webhook giữ các trường cũ, thêm phiên bản hợp
// đồng và kết quả đã che số cá nhân.
func publishAIDone(bridge *realtime.EventBridge, dispatcher *webhook.Dispatcher, st repository.Store, tenantID string, r model.Result) {
	ev := contracts.CallAIDone{CallId: r.CallID, AnalysisId: r.AnalysisID, ExternalRef: r.ExternalRef, Status: r.Status, Sentiment: r.Sentiment}
	if r.Score != nil {
		ev.AgentScore = *r.Score
	}
	_ = bridge.PublishAIDone(tenantID, ev)
	payload := map[string]any{
		"schema_version": r.SchemaVersion, "analysis_id": r.AnalysisID, "external_ref": r.ExternalRef, "status": r.Status, "insight": r,
	}
	if r.CallID != "" {
		payload["call_id"] = r.CallID
		if cl, err := st.GetCallLog(r.CallID); err == nil {
			payload["linked_id"] = cl.LinkedID
		}
	}
	dispatcher.Publish(tenantID, webhook.EventCallAIDone, payload)
}

// alertNotifiers dựng các kênh cảnh báo đã cấu hình; không cấu hình thì chỉ ghi log.
func alertNotifiers(cfg config.Config) []monitor.Notifier {
	var out []monitor.Notifier
	if cfg.AlertWebhookURL != "" {
		out = append(out, monitor.WebhookNotifier{URL: cfg.AlertWebhookURL, Env: cfg.AlertEnv})
	}
	if cfg.AlertTelegramBot != "" && cfg.AlertTelegramChat != "" {
		out = append(out, monitor.TelegramNotifier{Token: cfg.AlertTelegramBot, ChatID: cfg.AlertTelegramChat, Env: cfg.AlertEnv})
	}
	return out
}
