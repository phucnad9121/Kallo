package config

import (
	"errors"
	"fmt"
	"net"
	"net/url"
	"os"
	"strconv"
	"strings"
	"time"
)

// Config gom toàn bộ biến môi trường cho backend Go (không hard-code bí mật).
type Config struct {
	AsteriskWSAddr    string
	TURNHealthAddr    string
	HTTPAddr          string
	DatabaseURL       string
	RedisAddr         string
	RedisPassword     string
	MigrationsDir     string
	JWTSecret         string
	AdminEmail        string
	AdminPassword     string
	AMIAddr           string
	AMIUser           string
	AMISecret         string
	RecordingsDir     string
	GreetingsDir      string
	PJSIPGeneratedOut string
	STTBaseURL        string // endpoint tương thích OpenAI /audio/transcriptions
	STTAPIKey         string
	STTModel          string
	STTPriceHour      float64 // USD mỗi giờ âm thanh, 0 = bảng giá có sẵn
	LLMBaseURL        string
	LLMAPIKey         string
	LLMModel          string
	LLMPriceIn        float64 // USD mỗi triệu token, 0 = bảng giá có sẵn
	LLMPriceOut       float64
	AIConcurrency     int    // số cuộc gọi ai-worker xử lý cùng lúc
	AIUploadsDir      string // file ghi âm web khác gửi qua API
	AIAliveFile       string // ai-worker chạm file này đều đặn để healthcheck biết còn sống
	VoiceWSURL        string        // địa chỉ WebSocket SIP trả cho trình duyệt kèm voice-token
	VoiceTokenTTL     time.Duration // thời hạn mỗi voice-token
	PublicBaseURL     string        // địa chỉ công khai của API, dùng dựng URL ghi âm ký tạm thời
	RecordingURLTTL   time.Duration // thời hạn URL ghi âm cho hệ thống ngoài
	WebhookAllowHTTP  bool          // cho phép đăng ký webhook http:// (chỉ nên bật khi dev)
	CORSOrigin        string        // origin được phép gọi API từ trình duyệt ("*" khi dev)
	SIPDomainSuffix   string        // đuôi domain SIP theo tenant: <tenant>.<suffix>
	TURNURLs          []string      // ví dụ turn:kallo.vn:3478?transport=udp, trả kèm voice-token
	TURNUser          string
	TURNPassword      string
	AlertEnv          string        // tên môi trường hiện trong cảnh báo (staging, production)
	AlertWebhookURL   string        // webhook nhận cảnh báo sức khỏe (Slack/Discord/Google Chat)
	AlertTelegramBot  string        // token bot Telegram nhận cảnh báo
	AlertTelegramChat string        // chat_id Telegram nhận cảnh báo
	HealthInterval    time.Duration // chu kỳ giám sát sức khỏe nền
	LiveKitURL        string        // API nội bộ của LiveKit; trống = tắt gọi video
	LiveKitPublicURL  string        // địa chỉ WebSocket LiveKit trả cho trình duyệt
	LiveKitKey        string
	LiveKitSecret     string
	VideoLinkBase     string // gốc của link mời khách
	VideoMaxActive    int    // số phòng video đồng thời tối đa
}

func Load() Config {
	c := Config{
		AsteriskWSAddr:    envOr("ASTERISK_WS_ADDR", "asterisk:8088"),
		TURNHealthAddr:    envOr("TURN_HEALTH_ADDR", "coturn:3478"),
		HTTPAddr:          envOr("HTTP_ADDR", ":8080"),
		DatabaseURL:       envOr("DATABASE_URL", ""),
		RedisAddr:         envOr("REDIS_ADDR", "127.0.0.1:6379"),
		RedisPassword:     os.Getenv("REDIS_PASSWORD"),
		MigrationsDir:     envOr("MIGRATIONS_DIR", "migrations"),
		JWTSecret:         os.Getenv("JWT_SECRET"),
		AdminEmail:        envOr("ADMIN_EMAIL", "admin@kallo.local"),
		AdminPassword:     os.Getenv("ADMIN_PASSWORD"),
		AMIAddr:           envOr("AMI_ADDR", "127.0.0.1:5038"),
		AMIUser:           envOr("AMI_USER", "kallo"),
		AMISecret:         envOr("AMI_SECRET", ""),
		RecordingsDir:     envOr("RECORDINGS_DIR", "/var/spool/asterisk/recordings"),
		GreetingsDir:      envOr("GREETINGS_DIR", ""),
		PJSIPGeneratedOut: envOr("PJSIP_GENERATED_OUT", "/etc/asterisk/pjsip_generated/extensions.conf"),
		STTBaseURL:        envOr("STT_BASE_URL", "https://api.groq.com/openai/v1"),
		STTAPIKey:         envOr("STT_API_KEY", os.Getenv("GROQ_API_KEY")),
		STTModel:          envOr("STT_MODEL", "whisper-large-v3-turbo"),
		STTPriceHour:      floatOr("STT_PRICE_PER_HOUR"),
		LLMBaseURL:        envOr("LLM_BASE_URL", "https://api.groq.com/openai/v1"),
		LLMAPIKey:         envOr("LLM_API_KEY", os.Getenv("GROQ_API_KEY")),
		LLMModel:          envOr("LLM_MODEL", "openai/gpt-oss-120b"),
		LLMPriceIn:        floatOr("LLM_PRICE_IN"),
		LLMPriceOut:       floatOr("LLM_PRICE_OUT"),
		AIConcurrency:     max(1, int(floatOr("AI_WORKER_CONCURRENCY"))),
		AIUploadsDir:      envOr("AI_UPLOADS_DIR", "/var/lib/kallo/ai-uploads"),
		AIAliveFile:       envOr("AI_ALIVE_FILE", "/tmp/ai-worker.alive"),
		VoiceWSURL:        envOr("VOICE_WS_URL", "ws://localhost:8088/ws"),
		VoiceTokenTTL:     durationOr("VOICE_TOKEN_TTL", time.Hour),
		PublicBaseURL:     envOr("PUBLIC_BASE_URL", "http://localhost:8081"),
		RecordingURLTTL:   durationOr("RECORDING_URL_TTL", time.Hour),
		WebhookAllowHTTP:  os.Getenv("WEBHOOK_ALLOW_HTTP") == "true",
		CORSOrigin:        envOr("CORS_ORIGIN", "*"),
		SIPDomainSuffix:   envOr("SIP_DOMAIN_SUFFIX", "kallo.local"),
		TURNURLs:          splitList(os.Getenv("TURN_URLS")),
		TURNUser:          os.Getenv("TURN_USER"),
		TURNPassword:      os.Getenv("TURN_PASSWORD"),
		AlertEnv:          envOr("ALERT_ENV", "dev"),
		AlertWebhookURL:   os.Getenv("ALERT_WEBHOOK_URL"),
		AlertTelegramBot:  os.Getenv("ALERT_TELEGRAM_BOT_TOKEN"),
		AlertTelegramChat: os.Getenv("ALERT_TELEGRAM_CHAT_ID"),
		HealthInterval:    secondsOr("HEALTH_INTERVAL", 10*time.Second),
		LiveKitURL:        os.Getenv("LIVEKIT_URL"),
		LiveKitPublicURL:  os.Getenv("LIVEKIT_PUBLIC_URL"),
		LiveKitKey:        envOr("LIVEKIT_API_KEY", "kallo"),
		LiveKitSecret:     os.Getenv("LIVEKIT_API_SECRET"),
		VideoLinkBase:     strings.TrimRight(os.Getenv("VIDEO_LINK_BASE_URL"), "/"),
		VideoMaxActive:    10,
	}
	if n, err := strconv.Atoi(os.Getenv("VIDEO_MAX_ACTIVE")); err == nil && n > 0 {
		c.VideoMaxActive = n
	}
	// Bỏ trống hai địa chỉ công khai thì suy từ PUBLIC_BASE_URL (Caddy phục vụ chung một tên miền).
	host, https := strings.CutPrefix(strings.TrimRight(c.PublicBaseURL, "/"), "https://")
	if c.LiveKitPublicURL == "" {
		c.LiveKitPublicURL = "ws://localhost:7880"
		if https {
			c.LiveKitPublicURL = "wss://" + host
		}
	}
	if c.VideoLinkBase == "" {
		c.VideoLinkBase = "http://localhost:5173"
		if https {
			c.VideoLinkBase = "https://" + host
		}
	}
	return c
}

// VideoEnabled: gọi video chỉ bật khi có cả địa chỉ và bí mật LiveKit.
func (c Config) VideoEnabled() bool { return c.LiveKitURL != "" && c.LiveKitSecret != "" }

// weakMarkers: chuỗi thường gặp trong mật khẩu mẫu/dev, gặp là coi như chưa đổi.
var weakMarkers = []string{"doi_", "change", "dev-only", "admin123", "password", "secret", "123456"}

// checkSecret báo lỗi nếu bí mật trống, quá ngắn hoặc vẫn là giá trị mẫu.
func checkSecret(name, v string, minLen int) error {
	if v == "" {
		return fmt.Errorf("%s chưa được đặt", name)
	}
	if len(v) < minLen {
		return fmt.Errorf("%s quá ngắn (cần ít nhất %d ký tự)", name, minLen)
	}
	low := strings.ToLower(v)
	for _, m := range weakMarkers {
		if strings.Contains(low, m) {
			return fmt.Errorf("%s vẫn là giá trị mẫu/dev, hãy chạy make secrets", name)
		}
	}
	return nil
}

// Validate dừng backend ngay khi khởi động nếu thiếu bí mật hoặc còn dùng mật khẩu dev.
// Trả về tất cả lỗi cùng lúc để sửa .env một lần.
func (c Config) Validate() error {
	errs := []error{
		checkSecret("JWT_SECRET", c.JWTSecret, 32),
		checkSecret("ADMIN_PASSWORD", c.AdminPassword, 12),
		checkSecret("AMI_SECRET", c.AMISecret, 16),
		checkSecret("REDIS_PASSWORD", c.RedisPassword, 16),
	}
	if c.DatabaseURL != "" {
		u, err := url.Parse(c.DatabaseURL)
		if err != nil {
			errs = append(errs, fmt.Errorf("DATABASE_URL không hợp lệ: %w", err))
		} else {
			pw, _ := u.User.Password()
			errs = append(errs, checkSecret("POSTGRES_PASSWORD", pw, 16))
		}
	}
	if c.VideoEnabled() {
		errs = append(errs, checkSecret("LIVEKIT_API_SECRET", c.LiveKitSecret, 32))
	}
	errs = append(errs, c.validateVoiceNetwork())
	return errors.Join(errs...)
}

// Môi trường public không được phát voice-token trỏ về máy của người dùng.
func (c Config) validateVoiceNetwork() error {
	base, err := url.Parse(c.PublicBaseURL)
	if err != nil {
		return errors.New("PUBLIC_BASE_URL không hợp lệ")
	}
	if base.Scheme != "https" {
		return nil
	} // giữ cấu hình local HTTP hiện hành
	local := func(host string) bool {
		ip := net.ParseIP(host)
		return host == "" || host == "localhost" || strings.HasSuffix(host, ".localhost") || (ip != nil && (ip.IsLoopback() || ip.IsUnspecified()))
	}
	if local(base.Hostname()) {
		return errors.New("PUBLIC_BASE_URL HTTPS cần hostname truy cập được từ thiết bị khác")
	}
	ws, err := url.Parse(c.VoiceWSURL)
	if err != nil || ws.Scheme != "wss" || local(ws.Hostname()) {
		return errors.New("VOICE_WS_URL phải là WSS công khai khi PUBLIC_BASE_URL dùng HTTPS")
	}
	for _, raw := range c.TURNURLs {
		scheme, rest, ok := strings.Cut(raw, ":")
		if !ok || (scheme != "stun" && scheme != "stuns" && scheme != "turn" && scheme != "turns") {
			return errors.New("TURN_URLS có scheme không hợp lệ")
		}
		u, err := url.Parse("https://" + rest)
		if err != nil || local(u.Hostname()) || u.User != nil {
			return errors.New("TURN_URLS cần hostname truy cập được, không chứa thông tin đăng nhập")
		}
		if strings.HasPrefix(scheme, "turn") && (c.TURNUser == "" || c.TURNPassword == "") {
			return errors.New("TURN_URLS cần TURN_USER và TURN_PASSWORD")
		}
	}
	return nil
}

func splitList(v string) []string {
	var out []string
	for _, p := range strings.Split(v, ",") {
		if p = strings.TrimSpace(p); p != "" {
			out = append(out, p)
		}
	}
	return out
}

func envOr(key, fallback string) string {
	if v := os.Getenv(key); v != "" {
		return v
	}
	return fallback
}

// floatOr đọc số không âm, thiếu hoặc sai thì trả 0.
func floatOr(key string) float64 {
	if v, err := strconv.ParseFloat(os.Getenv(key), 64); err == nil && v > 0 {
		return v
	}
	return 0
}

func durationOr(key string, def time.Duration) time.Duration {
	if d, err := time.ParseDuration(os.Getenv(key)); err == nil && d >= time.Minute {
		return d
	}
	return def
}

// secondsOr đọc khoảng thời gian (ví dụ "10s"), tối thiểu 2 giây để tránh dồn probe.
func secondsOr(key string, def time.Duration) time.Duration {
	if d, err := time.ParseDuration(os.Getenv(key)); err == nil && d >= 2*time.Second {
		return d
	}
	return def
}
