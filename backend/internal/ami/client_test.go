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

func TestClientRetriesWhenAsteriskInitiallyUnavailable(t *testing.T) {
	ln, err := net.Listen("tcp", "127.0.0.1:0")
	if err != nil {
		t.Fatal(err)
	}
	address := ln.Addr().String()
	ln.Close()
	ctx, cancel := context.WithTimeout(context.Background(), 3*time.Second)
	defer cancel()
	ready := make(chan struct{}, 1)
	client := NewClient(ClientConfig{Addr: address, Username: "test", Secret: "test", InitialBackoff: 10 * time.Millisecond, MaxBackoff: 30 * time.Millisecond,
		OnConnected: func(context.Context, *Client) {
			select {
			case ready <- struct{}{}:
			default:
			}
		}})
	if err = client.Start(ctx); err == nil {
		t.Fatal("expected initial connection failure")
	}
	defer client.Close()
	ln, err = net.Listen("tcp", address)
	if err != nil {
		t.Fatal(err)
	}
	defer ln.Close()
	go func() {
		conn, e := ln.Accept()
		if e != nil {
			return
		}
		defer conn.Close()
		fmt.Fprint(conn, "Asterisk Call Manager/9.0.0\r\n")
		reader := bufio.NewReader(conn)
		for {
			msg, e := ReadMessage(reader)
			if e != nil {
				return
			}
			fmt.Fprintf(conn, "Response: Success\r\nActionID: %s\r\n\r\n", msg["ActionID"])
		}
	}()
	select {
	case <-ready:
	case <-ctx.Done():
		t.Fatal("initial failure did not recover")
	}
	if _, err = client.SendAction(ctx, map[string]string{"Action": "Ping"}); err != nil {
		t.Fatal(err)
	}
}

func TestClientDoesNotSilentlyDropBurstEvents(t *testing.T) {
	ln, err := net.Listen("tcp", "127.0.0.1:0")
	if err != nil {
		t.Fatal(err)
	}
	defer ln.Close()
	ctx, cancel := context.WithTimeout(context.Background(), 3*time.Second)
	defer cancel()
	go func() {
		conn, e := ln.Accept()
		if e != nil {
			return
		}
		defer conn.Close()
		fmt.Fprint(conn, "Asterisk Call Manager/9.0.0\r\n")
		msg, e := ReadMessage(bufio.NewReader(conn))
		if e != nil {
			return
		}
		fmt.Fprintf(conn, "Response: Success\r\nActionID: %s\r\n\r\n", msg["ActionID"])
		for i := 0; i < 400; i++ {
			fmt.Fprintf(conn, "Event: CoreShowChannel\r\nLinkedid: %d\r\n\r\n", i)
		}
		<-ctx.Done()
	}()
	client := NewClient(ClientConfig{Addr: ln.Addr().String(), Username: "test", Secret: "test"})
	if err = client.Start(ctx); err != nil {
		t.Fatal(err)
	}
	defer client.Close()
	time.Sleep(10 * time.Millisecond) // Buộc vượt buffer 256 trước khi đọc.
	for i := 0; i < 400; i++ {
		select {
		case msg := <-client.Events():
			if msg["Linkedid"] != fmt.Sprint(i) {
				t.Fatal("event lost or reordered")
			}
		case <-ctx.Done():
			t.Fatal("burst truncated")
		}
	}
}
