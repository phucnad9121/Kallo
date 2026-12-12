package config

import "os"

// Config gom toàn bộ biến môi trường cho backend Go (không hard-code bí mật).
type Config struct {
	HTTPAddr          string
	DatabaseURL       string
	JWTSecret         string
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
		JWTSecret:         envOr("JWT_SECRET", "dev-only-jwt-secret-change-me"),
		AMIAddr:           envOr("AMI_ADDR", "127.0.0.1:5038"),
		AMIUser:           envOr("AMI_USER", "kallo"),
		AMISecret:         envOr("AMI_SECRET", ""),
		RecordingsDir:     envOr("RECORDINGS_DIR", "/var/spool/asterisk/recordings"),
		PJSIPGeneratedOut: envOr("PJSIP_GENERATED_OUT", "infra/asterisk/conf/pjsip_generated.conf"),
		GroqAPIKey:        os.Getenv("GROQ_API_KEY"),
		LLMBaseURL:        envOr("LLM_BASE_URL", "https://api.groq.com/openai/v1"),
		LLMAPIKey:         envOr("LLM_API_KEY", os.Getenv("GROQ_API_KEY")),
		LLMModel:          envOr("LLM_MODEL", "llama-3.3-70b-versatile"),
	}
}

func envOr(key, fallback string) string {
	if v := os.Getenv(key); v != "" {
		return v
	}
	return fallback
}
