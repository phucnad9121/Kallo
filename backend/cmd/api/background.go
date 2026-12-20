package main

import (
	"context"
	"time"
)

// Mỗi tác vụ có worker tuần tự riêng, không sinh job chồng khi xử lý chậm.
func runPeriodic(ctx context.Context, interval time.Duration, task func(context.Context)) {
	ticker := time.NewTicker(interval)
	defer ticker.Stop()
	for {
		select {
		case <-ctx.Done():
			return
		case <-ticker.C:
			if ctx.Err() != nil {
				return
			}
			task(ctx)
		}
	}
}
