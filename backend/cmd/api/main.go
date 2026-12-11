package main

import (
	"log/slog"
	"net/http"
	"os"

	"github.com/phucnad9121/kallo/backend/internal/config"
	"github.com/phucnad9121/kallo/backend/internal/httpapi"
)

func main() {
	cfg := config.Load()
	logger := slog.New(slog.NewJSONHandler(os.Stdout, nil))
	srv := httpapi.NewServer(logger)

	logger.Info("kallo api listening", "addr", cfg.HTTPAddr)
	if err := http.ListenAndServe(cfg.HTTPAddr, srv); err != nil {
		logger.Error("server exited", "error", err)
		os.Exit(1)
	}
}
