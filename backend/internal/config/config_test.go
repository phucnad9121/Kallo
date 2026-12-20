package config

import (
	"strings"
	"testing"
)

func strongConfig() Config {
	return Config{
		JWTSecret:     strings.Repeat("a1", 24),
		AdminPassword: "Zq7xK2pLm9Wd",
		AMISecret:     "4f9c2e7a1b8d3c6e",
		RedisPassword: "9e2b7c4a1f8d6e3b",
		DatabaseURL:   "postgres://kallo:7c1e9a4b2d8f6e3a5b@postgres:5432/kallo",
	}
}

func TestValidateStrongConfigPasses(t *testing.T) {
	if err := strongConfig().Validate(); err != nil {
		t.Fatalf("cấu hình mạnh bị từ chối: %v", err)
	}
}

func TestValidateRejectsWeakSecrets(t *testing.T) {
	cases := map[string]func(*Config){
		"JWT_SECRET trống":        func(c *Config) { c.JWTSecret = "" },
		"JWT_SECRET ngắn":         func(c *Config) { c.JWTSecret = "abc123" },
		"JWT_SECRET mẫu":          func(c *Config) { c.JWTSecret = "dev-only-jwt-secret-change-me-please" },
		"ADMIN_PASSWORD admin123": func(c *Config) { c.AdminPassword = "admin123admin123" },
		"AMI_SECRET mẫu":          func(c *Config) { c.AMISecret = "doi_mat_khau_nay" },
		"REDIS_PASSWORD trống":    func(c *Config) { c.RedisPassword = "" },
		"POSTGRES_PASSWORD mẫu":   func(c *Config) { c.DatabaseURL = "postgres://kallo:doi_mat_khau_nay@pg/kallo" },
	}
	for name, mutate := range cases {
		c := strongConfig()
		mutate(&c)
		if err := c.Validate(); err == nil {
			t.Errorf("%s: mong đợi lỗi, nhận nil", name)
		}
	}
}

func TestValidateReportsAllErrors(t *testing.T) {
	err := Config{}.Validate()
	if err == nil {
		t.Fatal("cấu hình rỗng phải lỗi")
	}
	for _, k := range []string{"JWT_SECRET", "ADMIN_PASSWORD", "AMI_SECRET", "REDIS_PASSWORD"} {
		if !strings.Contains(err.Error(), k) {
			t.Errorf("thiếu lỗi cho %s: %v", k, err)
		}
	}
}

func TestPublicVoiceNetwork(t *testing.T) {
	base := strongConfig()
	base.PublicBaseURL = "https://pbx.example.org"
	base.VoiceWSURL = "wss://pbx.example.org/sip"
	base.TURNURLs = []string{"stun:turn.example.org:3478", "turn:turn.example.org:3478?transport=tcp", "turns:turn.example.org:5349?transport=tcp"}
	base.TURNUser, base.TURNPassword = "test-user", "test-password"
	if err := base.Validate(); err != nil {
		t.Fatal(err)
	}
	for _, mutate := range []func(*Config){
		func(c *Config) { c.VoiceWSURL = "ws://pbx.example.org/sip" },
		func(c *Config) { c.VoiceWSURL = "wss://127.0.0.1/sip" },
		func(c *Config) { c.TURNURLs = []string{"turn:localhost:3478"} },
		func(c *Config) { c.TURNURLs = []string{"http://turn.example.org"} },
		func(c *Config) { c.TURNPassword = "" },
	} {
		c := base
		mutate(&c)
		if c.Validate() == nil {
			t.Fatal("cấu hình public sai phải bị từ chối")
		}
	}
}
