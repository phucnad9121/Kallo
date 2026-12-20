package main

import (
	"context"
	"testing"
	"time"
)

func TestSlowAIWorkerDoesNotBlockPresence(t *testing.T) {
	ctx, cancel := context.WithCancel(context.Background())
	defer cancel()
	started := make(chan struct{})
	go runPeriodic(ctx, time.Millisecond, func(ctx context.Context) { close(started); <-ctx.Done() })
	<-started
	presence := make(chan struct{}, 1)
	go runPeriodic(ctx, time.Millisecond, func(context.Context) {
		select {
		case presence <- struct{}{}:
		default:
		}
	})
	select {
	case <-presence:
	case <-time.After(time.Second):
		t.Fatal("presence blocked by AI")
	}
}
