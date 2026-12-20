package realtime

import (
	"bufio"
	"context"
	"errors"
	"fmt"
	"io"
	"net"
	"strconv"
	"strings"
	"sync"
	"time"
)

var ErrKeyNotFound = errors.New("key not found")

// KVStore trừu tượng hóa thao tác lưu key có hạn (TTL) trên Redis hoặc bộ nhớ khi test.
type KVStore interface {
	SetEX(ctx context.Context, key, value string, ttl time.Duration) error
	Get(ctx context.Context, key string) (string, error)
	Del(ctx context.Context, key string) error
}

// RedisKV giao tiếp trực tiếp với Redis qua giao thức RESP2 (không cần thư viện ngoài).
type RedisKV struct {
	Addr     string
	Password string // requirepass của Redis; trống = không gửi AUTH
}

func (r *RedisKV) Ping(ctx context.Context) error {
	value, err := r.do(ctx, "PING")
	if err != nil {
		return err
	}
	if value != "PONG" {
		return errors.New("redis ping failed")
	}
	return nil
}

func (r *RedisKV) SetEX(ctx context.Context, key, value string, ttl time.Duration) error {
	sec := int(ttl.Seconds())
	if sec < 1 {
		sec = 1
	}
	_, err := r.do(ctx, "SET", key, value, "EX", strconv.Itoa(sec))
	return err
}

func (r *RedisKV) Get(ctx context.Context, key string) (string, error) {
	return r.do(ctx, "GET", key)
}

func (r *RedisKV) Del(ctx context.Context, key string) error {
	_, err := r.do(ctx, "DEL", key)
	return err
}

func (r *RedisKV) do(ctx context.Context, args ...string) (string, error) {
	var d net.Dialer
	conn, err := d.DialContext(ctx, "tcp", r.Addr)
	if err != nil {
		return "", err
	}
	defer conn.Close()
	deadline, hasDeadline := ctx.Deadline()
	if !hasDeadline {
		deadline = time.Now().Add(3 * time.Second)
	}
	_ = conn.SetDeadline(deadline)
	stopCancel := context.AfterFunc(ctx, func() { _ = conn.Close() })
	defer stopCancel()
	br := bufio.NewReader(conn)

	if r.Password != "" {
		if _, err := roundTrip(conn, br, "AUTH", r.Password); err != nil {
			return "", fmt.Errorf("redis auth: %w", err)
		}
	}
	return roundTrip(conn, br, args...)
}

// roundTrip gửi một lệnh RESP2 trên kết nối có sẵn và đọc một phản hồi.
func roundTrip(conn net.Conn, br *bufio.Reader, args ...string) (string, error) {
	var b strings.Builder
	fmt.Fprintf(&b, "*%d\r\n", len(args))
	for _, a := range args {
		fmt.Fprintf(&b, "$%d\r\n%s\r\n", len(a), a)
	}
	if _, err := conn.Write([]byte(b.String())); err != nil {
		return "", err
	}

	line, err := br.ReadString('\n')
	if err != nil {
		return "", err
	}
	line = strings.TrimRight(line, "\r\n")
	if len(line) == 0 {
		return "", errors.New("empty redis response")
	}
	switch line[0] {
	case '+', ':':
		return line[1:], nil
	case '-':
		return "", errors.New(line[1:])
	case '$':
		n, _ := strconv.Atoi(line[1:])
		if n < 0 {
			return "", ErrKeyNotFound
		}
		buf := make([]byte, n+2)
		if _, err := io.ReadFull(br, buf); err != nil {
			return "", err
		}
		return string(buf[:n]), nil
	default:
		return line, nil
	}
}

type memEntry struct {
	val       string
	expiresAt time.Time
}

// MemoryKV mô phỏng Redis có TTL để chạy unit test tức thời và xác định.
type MemoryKV struct {
	mu   sync.RWMutex
	data map[string]memEntry
	Now  func() time.Time
}

func NewMemoryKV() *MemoryKV {
	return &MemoryKV{
		data: make(map[string]memEntry),
		Now:  func() time.Time { return time.Now().UTC() },
	}
}

func (m *MemoryKV) SetEX(_ context.Context, key, value string, ttl time.Duration) error {
	m.mu.Lock()
	defer m.mu.Unlock()
	m.data[key] = memEntry{val: value, expiresAt: m.Now().Add(ttl)}
	return nil
}

func (m *MemoryKV) Get(_ context.Context, key string) (string, error) {
	m.mu.Lock()
	defer m.mu.Unlock()
	e, ok := m.data[key]
	if !ok {
		return "", ErrKeyNotFound
	}
	if !m.Now().Before(e.expiresAt) {
		delete(m.data, key)
		return "", ErrKeyNotFound
	}
	return e.val, nil
}

func (m *MemoryKV) Del(_ context.Context, key string) error {
	m.mu.Lock()
	defer m.mu.Unlock()
	delete(m.data, key)
	return nil
}
