package ami

import (
	"bufio"
	"context"
	"fmt"
	"net"
	"sync/atomic"
	"testing"
	"time"
)

func TestClientLoginActionAndReconnect(t *testing.T) {
	ln, err := net.Listen("tcp", "127.0.0.1:0")
	if err != nil {
		t.Fatalf("listen: %v", err)
	}
	defer ln.Close()

	var connCount atomic.Int32
	go func() {
		for {
			conn, err := ln.Accept()
			if err != nil {
				return
			}
			n := connCount.Add(1)
			go func(c net.Conn, num int32) {
				defer c.Close()
				_, _ = c.Write([]byte("Asterisk Call Manager/9.0.0\r\n"))
				br := bufio.NewReader(c)
				for {
					msg, err := ReadMessage(br)
					if err != nil {
						return
					}
					switch msg["Action"] {
					case "Login":
						if msg["Username"] == "kallo" && msg["Secret"] == "secret123" {
							_, _ = c.Write([]byte(fmt.Sprintf("Response: Success\r\nActionID: %s\r\nMessage: Authentication accepted\r\n\r\n", msg["ActionID"])))
							if num == 1 {
								_, _ = c.Write([]byte("Event: Newchannel\r\nChannel: PJSIP/101-1\r\nLinkedid: 1.1\r\n\r\n"))
							}
						} else {
							_, _ = c.Write([]byte(fmt.Sprintf("Response: Error\r\nActionID: %s\r\nMessage: Authentication failed\r\n\r\n", msg["ActionID"])))
						}
					case "Ping":
						_, _ = c.Write([]byte(fmt.Sprintf("Response: Success\r\nActionID: %s\r\nPing: Pong\r\n\r\n", msg["ActionID"])))
						if num == 1 {
							// Chủ động đóng kết nối lần 1 để test tự động reconnect
							return
						}
					}
				}
			}(conn, n)
		}
	}()

	ctx, cancel := context.WithTimeout(context.Background(), 5*time.Second)
	defer cancel()

	client := NewClient(ClientConfig{
		Addr:           ln.Addr().String(),
		Username:       "kallo",
		Secret:         "secret123",
		InitialBackoff: 50 * time.Millisecond,
		MaxBackoff:     200 * time.Millisecond,
	})
	if err := client.Start(ctx); err != nil {
		t.Fatalf("Start failed: %v", err)
	}
	defer client.Close()

	// Nhận event từ server giả
	select {
	case ev := <-client.Events():
		if ev["Event"] != "Newchannel" {
			t.Fatalf("expected Newchannel, got %v", ev["Event"])
		}
	case <-time.After(2 * time.Second):
		t.Fatal("timeout waiting for event")
	}

	// Gửi Ping (server sẽ đóng sau khi trả Pong)
	resp, err := client.SendAction(ctx, map[string]string{"Action": "Ping"})
	if err != nil || resp["Ping"] != "Pong" {
		t.Fatalf("Ping 1 failed: resp=%v err=%v", resp, err)
	}

	// Đợi client tự reconnect lần 2 rồi gửi Ping lần nữa
	deadline := time.Now().Add(2 * time.Second)
	for time.Now().Before(deadline) {
		if connCount.Load() >= 2 {
			break
		}
		time.Sleep(30 * time.Millisecond)
	}
	if connCount.Load() < 2 {
		t.Fatalf("expected client to reconnect, connCount=%d", connCount.Load())
	}

	resp2, err := client.SendAction(ctx, map[string]string{"Action": "Ping"})
	if err != nil || resp2["Ping"] != "Pong" {
		t.Fatalf("Ping 2 after reconnect failed: resp=%v err=%v", resp2, err)
	}
}
