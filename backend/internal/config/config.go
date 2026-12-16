package config

import (
	"os"
	"time"
)

// Config gom toàn bộ biến môi trường cho backend Go (không hard-code bí mật).
type Config struct {
	HTTPAddr          string
	DatabaseURL       string
	RedisAddr         string
	MigrationsDir     string
	JWTSecret         string
	AdminEmail        string
	AdminPassword     string
	AMIAddr           string
	AMIUser           string
	AMISecret         string
	RecordingsDir     string
	PJSIPGeneratedOut string
	GroqAPIKey        string
	LLMBaseURL        string
	LLMAPIKey         string
	LLMModel          string
	VoiceWSURL        string        // địa chỉ WebSocket SIP trả cho trình duyệt kèm voice-token
	VoiceTokenTTL     time.Duration // thời hạn mỗi voice-token
}

func Load() Config {
	return Config{
		HTTPAddr:          envOr("HTTP_ADDR", ":8080"),
		DatabaseURL:       envOr("DATABASE_URL", ""),
		RedisAddr:         envOr("REDIS_ADDR", "127.0.0.1:6379"),
		MigrationsDir:     envOr("MIGRATIONS_DIR", "migrations"),
		JWTSecret:         envOr("JWT_SECRET", "dev-only-jwt-secret-change-me"),
		AdminEmail:        envOr("ADMIN_EMAIL", "admin@kallo.local"),
		AdminPassword:     envOr("ADMIN_PASSWORD", "admin123"),
		AMIAddr:           envOr("AMI_ADDR", "127.0.0.1:5038"),
		AMIUser:           envOr("AMI_USER", "kallo"),
		AMISecret:         envOr("AMI_SECRET", ""),
		RecordingsDir:     envOr("RECORDINGS_DIR", "/var/spool/asterisk/recordings"),
		PJSIPGeneratedOut: envOr("PJSIP_GENERATED_OUT", "/etc/asterisk/pjsip_generated/extensions.conf"),
		GroqAPIKey:        os.Getenv("GROQ_API_KEY"),
		LLMBaseURL:        envOr("LLM_BASE_URL", "https://api.groq.com/openai/v1"),
		LLMAPIKey:         envOr("LLM_API_KEY", os.Getenv("GROQ_API_KEY")),
		LLMModel:          envOr("LLM_MODEL", "openai/gpt-oss-20b"),
		VoiceWSURL:        envOr("VOICE_WS_URL", "ws://localhost:8088/ws"),
		VoiceTokenTTL:     durationOr("VOICE_TOKEN_TTL", time.Hour),
	}
}

func envOr(key, fallback string) string {
	if v := os.Getenv(key); v != "" {
		return v
	}
	return fallback
}

func durationOr(key string, def time.Duration) time.Duration {
	if d, err := time.ParseDuration(os.Getenv(key)); err == nil && d >= time.Minute {
		return d
	}
	return def
}
