package realtime

import (
	"context"
	"net"
	"testing"
	"time"
)

func TestRedisPingCancellationClosesStalledConnection(t *testing.T) {
	listener, err := net.Listen("tcp", "127.0.0.1:0")
	if err != nil {
		t.Fatal(err)
	}
	defer listener.Close()
	ctx, cancel := context.WithCancel(context.Background())
	defer cancel()
	accepted := make(chan struct{})
	go func() {
		conn, err := listener.Accept()
		if err != nil {
			return
		}
		defer conn.Close()
		close(accepted)
		<-ctx.Done()
	}()
	result := make(chan error, 1)
	go func() { result <- (&RedisKV{Addr: listener.Addr().String()}).Ping(ctx) }()
	<-accepted
	cancel()
	select {
	case err := <-result:
		if err == nil {
			t.Fatal("stalled redis returned healthy")
		}
	case <-time.After(time.Second):
		t.Fatal("redis read ignored cancellation")
	}
}
