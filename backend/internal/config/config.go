package config

import "os"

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
		AMISecret:         envOr("AMI_SECRET", "kallo_ami_dev_only"),
		RecordingsDir:     envOr("RECORDINGS_DIR", "/var/spool/asterisk/recordings"),
		PJSIPGeneratedOut: envOr("PJSIP_GENERATED_OUT", "/etc/asterisk/pjsip_generated/extensions.conf"),
		GroqAPIKey:        os.Getenv("GROQ_API_KEY"),
		LLMBaseURL:        envOr("LLM_BASE_URL", "https://api.groq.com/openai/v1"),
		LLMAPIKey:         envOr("LLM_API_KEY", os.Getenv("GROQ_API_KEY")),
		LLMModel:          envOr("LLM_MODEL", "openai/gpt-oss-20b"),
	}
}

func envOr(key, fallback string) string {
	if v := os.Getenv(key); v != "" {
		return v
	}
	return fallback
}
