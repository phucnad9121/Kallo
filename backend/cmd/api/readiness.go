package main

import (
	"context"
	"net"
	"time"
)

// TCP probe chỉ xác nhận listener, không khẳng định ICE/TURN relay/audio đã hoạt động.
func listenerProbe(address string) func(context.Context) error {
	return func(ctx context.Context) error {
		dialer := net.Dialer{Timeout: time.Second}
		conn, err := dialer.DialContext(ctx, "tcp", address)
		if err == nil {
			_ = conn.Close()
		}
		return err
	}
}
