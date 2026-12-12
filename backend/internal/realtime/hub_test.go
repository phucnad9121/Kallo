package realtime

import (
	"bufio"
	"encoding/binary"
	"io"
	"net"
	"net/http"
	"net/http/httptest"
	"strings"
	"testing"
	"time"

	"github.com/phucnad9121/kallo/backend/internal/auth"
)

type testWSClient struct {
	conn net.Conn
	br   *bufio.Reader
}

func dialTestWS(t *testing.T, serverURL, token string) (*testWSClient, int) {
	t.Helper()
	addr := strings.TrimPrefix(serverURL, "http://")
	conn, err := net.DialTimeout("tcp", addr, 2*time.Second)
	if err != nil {
		t.Fatalf("dial ws: %v", err)
	}
	req := "GET /ws?token=" + token + " HTTP/1.1\r\n" +
		"Host: " + addr + "\r\n" +
		"Upgrade: websocket\r\n" +
		"Connection: Upgrade\r\n" +
		"Sec-WebSocket-Key: dGhlIHNhbXBsZSBub25jZQ==\r\n" +
		"Sec-WebSocket-Version: 13\r\n\r\n"
	_, _ = conn.Write([]byte(req))

	br := bufio.NewReader(conn)
	statusLine, err := br.ReadString('\n')
	if err != nil {
		t.Fatalf("read status: %v", err)
	}
	for {
		line, err := br.ReadString('\n')
		if err != nil || strings.TrimSpace(line) == "" {
			break
		}
	}
	if strings.Contains(statusLine, "401") {
		_ = conn.Close()
		return nil, http.StatusUnauthorized
	}
	if !strings.Contains(statusLine, "101") {
		_ = conn.Close()
		t.Fatalf("unexpected ws status: %s", statusLine)
	}
	return &testWSClient{conn: conn, br: br}, http.StatusSwitchingProtocols
}

func (c *testWSClient) sendMasked(opcode byte, payload []byte) {
	mask := [4]byte{1, 2, 3, 4}
	buf := []byte{0x80 | opcode, 0x80 | byte(len(payload)), mask[0], mask[1], mask[2], mask[3]}
	for i, b := range payload {
		buf = append(buf, b^mask[i%4])
	}
	_, _ = c.conn.Write(buf)
}

func (c *testWSClient) readFrame(t *testing.T, timeout time.Duration) (byte, []byte, error) {
	t.Helper()
	_ = c.conn.SetReadDeadline(time.Now().Add(timeout))
	var hdr [2]byte
	if _, err := io.ReadFull(c.br, hdr[:]); err != nil {
		return 0, nil, err
	}
	op := hdr[0] & 0x0F
	n := int(hdr[1] & 0x7F)
	if n == 126 {
		var ext [2]byte
		_, _ = io.ReadFull(c.br, ext[:])
		n = int(binary.BigEndian.Uint16(ext[:]))
	}
	body := make([]byte, n)
	if _, err := io.ReadFull(c.br, body); err != nil {
		return 0, nil, err
	}
	return op, body, nil
}

func TestHubAuthTenantIsolationAndPingPong(t *testing.T) {
	tm := auth.NewTokenManager("ws-secret")
	hub := NewHub()
	mux := http.NewServeMux()
	mux.HandleFunc("GET /ws", hub.ServeWS(tm))
	srv := httptest.NewServer(mux)
	defer srv.Close()

	// Không có token -> 401
	if _, code := dialTestWS(t, srv.URL, "bad-token"); code != http.StatusUnauthorized {
		t.Fatalf("bad token code = %d, want 401", code)
	}

	tokA1, _ := tm.Sign(auth.Claims{Sub: "a1", TenantID: "tenant-a", Role: "agent"}, time.Hour)
	tokA2, _ := tm.Sign(auth.Claims{Sub: "a2", TenantID: "tenant-a", Role: "supervisor"}, time.Hour)
	tokB1, _ := tm.Sign(auth.Claims{Sub: "b1", TenantID: "tenant-b", Role: "agent"}, time.Hour)

	cA1, _ := dialTestWS(t, srv.URL, tokA1)
	defer cA1.conn.Close()
	cA2, _ := dialTestWS(t, srv.URL, tokA2)
	defer cA2.conn.Close()
	cB1, _ := dialTestWS(t, srv.URL, tokB1)
	defer cB1.conn.Close()

	// Đợi hub đăng ký đủ client
	deadline := time.Now().Add(time.Second)
	for time.Now().Before(deadline) && (hub.RoomSize("tenant-a") != 2 || hub.RoomSize("tenant-b") != 1) {
		time.Sleep(10 * time.Millisecond)
	}
	if hub.RoomSize("tenant-a") != 2 || hub.RoomSize("tenant-b") != 1 {
		t.Fatalf("room sizes: a=%d b=%d, want 2 and 1", hub.RoomSize("tenant-a"), hub.RoomSize("tenant-b"))
	}

	// Ping/Pong control frame
	cA1.sendMasked(opPing, []byte("hi"))
	op, body, err := cA1.readFrame(t, time.Second)
	if err != nil || op != opPong || string(body) != "hi" {
		t.Fatalf("ping/pong failed: op=%d body=%q err=%v", op, body, err)
	}

	// Broadcast chỉ tới tenant-a, không rò sang tenant-b
	hub.Broadcast("tenant-a", []byte(`{"type":"call.ringing"}`))
	for idx, c := range []*testWSClient{cA1, cA2} {
		op, msg, err := c.readFrame(t, time.Second)
		if err != nil || op != opText || string(msg) != `{"type":"call.ringing"}` {
			t.Fatalf("client A%d did not receive broadcast: op=%d msg=%q err=%v", idx+1, op, msg, err)
		}
	}
	if _, msg, err := cB1.readFrame(t, 120*time.Millisecond); err == nil {
		t.Fatalf("tenant-b unexpectedly received message: %q", msg)
	}
}
