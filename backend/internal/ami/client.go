package ami

import (
	"bufio"
	"context"
	"errors"
	"fmt"
	"net"
	"sync"
	"sync/atomic"
	"time"
)

// ClientConfig chứa thông tin kết nối AMI.
type ClientConfig struct {
	Addr           string
	Username       string
	Secret         string
	InitialBackoff time.Duration
	MaxBackoff     time.Duration
	OnConnected    func(ctx context.Context, c *Client)
}

// Client quản lý kết nối TCP tới Asterisk AMI, tự động nối lại và gửi Action kèm ActionID.
type Client struct {
	cfg    ClientConfig
	events chan Message

	mu               sync.Mutex
	conn             net.Conn
	reader           *bufio.Reader
	pending          map[string]chan Message
	seq              atomic.Uint64
	cancel           context.CancelFunc
	connectionCancel context.CancelFunc
	done             chan struct{}
}

func NewClient(cfg ClientConfig) *Client {
	if cfg.InitialBackoff <= 0 {
		cfg.InitialBackoff = 100 * time.Millisecond
	}
	if cfg.MaxBackoff <= 0 {
		cfg.MaxBackoff = 5 * time.Second
	}
	return &Client{
		cfg:     cfg,
		events:  make(chan Message, 256),
		pending: make(map[string]chan Message),
		done:    make(chan struct{}),
	}
}

func (c *Client) Events() <-chan Message { return c.events }

// Start kết nối tới AMI và chạy vòng lặp tự động nối lại khi mất kết nối.
func (c *Client) Start(ctx context.Context) error {
	runCtx, cancel := context.WithCancel(ctx)
	c.cancel = cancel

	if err := c.connectAndLogin(runCtx); err != nil {
		// Backend vẫn hoạt động và thử lại khi Asterisk chưa lên cùng lúc.
		go c.loop(runCtx)
		return err
	}

	go c.loop(runCtx)
	return nil
}

// Close đóng kết nối và dừng vòng lặp reconnect.
func (c *Client) Close() {
	if c.cancel != nil {
		c.cancel()
	}
	c.mu.Lock()
	if c.conn != nil {
		_ = c.conn.Close()
	}
	c.mu.Unlock()
	<-c.done
}

func (c *Client) connectAndLogin(ctx context.Context) error {
	d := net.Dialer{Timeout: 5 * time.Second}
	conn, err := d.DialContext(ctx, "tcp", c.cfg.Addr)
	if err != nil {
		return err
	}
	br := bufio.NewReader(conn)
	_ = conn.SetDeadline(time.Now().Add(5 * time.Second))
	// Đọc dòng banner chào "Asterisk Call Manager/..."
	_, _ = br.ReadString('\n')

	loginID := fmt.Sprintf("login-%d", c.seq.Add(1))
	payload := FormatAction(map[string]string{
		"Action":   "Login",
		"ActionID": loginID,
		"Username": c.cfg.Username,
		"Secret":   c.cfg.Secret,
	})
	if _, err := conn.Write([]byte(payload)); err != nil {
		_ = conn.Close()
		return err
	}
	resp, err := ReadMessage(br)
	if err != nil {
		_ = conn.Close()
		return err
	}
	if resp["Response"] != "Success" {
		_ = conn.Close()
		return fmt.Errorf("ami login failed: %s", resp["Message"])
	}

	c.mu.Lock()
	connectionCtx, connectionCancel := context.WithCancel(ctx)
	c.connectionCancel = connectionCancel
	c.conn = conn
	c.reader = br
	c.mu.Unlock()
	_ = conn.SetDeadline(time.Time{})
	if c.cfg.OnConnected != nil {
		go c.cfg.OnConnected(connectionCtx, c)
	}
	go c.heartbeat(connectionCtx, conn)
	return nil
}

func (c *Client) loop(ctx context.Context) {
	defer close(c.done)
	backoff := c.cfg.InitialBackoff

	for {
		c.mu.Lock()
		conn := c.conn
		br := c.reader
		c.mu.Unlock()

		if conn != nil && br != nil {
			c.readLoop(ctx, br)
			c.mu.Lock()
			_ = conn.Close()
			if c.connectionCancel != nil {
				c.connectionCancel()
			}
			if c.conn == conn {
				c.conn = nil
				c.reader = nil
			}
			// Đánh thức các Action đang chờ khi rớt mạng
			for id, ch := range c.pending {
				close(ch)
				delete(c.pending, id)
			}
			c.mu.Unlock()
		}

		if ctx.Err() != nil {
			return
		}
		select {
		case <-ctx.Done():
			return
		case <-time.After(backoff):
		}
		if err := c.connectAndLogin(ctx); err == nil {
			backoff = c.cfg.InitialBackoff
		} else {
			backoff *= 2
			if backoff > c.cfg.MaxBackoff {
				backoff = c.cfg.MaxBackoff
			}
		}
	}
}

func (c *Client) readLoop(ctx context.Context, br *bufio.Reader) {
	for {
		msg, err := ReadMessage(br)
		if err != nil {
			return
		}
		if id := msg["ActionID"]; id != "" && msg["Response"] != "" {
			c.mu.Lock()
			ch, ok := c.pending[id]
			if ok {
				delete(c.pending, id)
			}
			c.mu.Unlock()
			if ok {
				ch <- msg
				close(ch)
			}
			continue
		}
		if msg["Event"] != "" {
			select {
			case c.events <- msg:
			case <-ctx.Done():
				return
			}
		}
	}
}

// SendAction gửi lệnh AMI kèm ActionID tự sinh và đợi Response tương ứng.
func (c *Client) SendAction(ctx context.Context, fields map[string]string) (Message, error) {
	actionID := fmt.Sprintf("act-%d", c.seq.Add(1))
	return c.sendAction(ctx, fields, actionID)
}

func (c *Client) sendAction(ctx context.Context, fields map[string]string, actionID string) (Message, error) {
	out := make(map[string]string, len(fields)+1)
	for k, v := range fields {
		out[k] = v
	}
	out["ActionID"] = actionID
	ch := make(chan Message, 1)

	c.mu.Lock()
	if err := ctx.Err(); err != nil {
		c.mu.Unlock()
		return nil, err
	}
	conn := c.conn
	if conn == nil {
		c.mu.Unlock()
		return nil, errors.New("ami client not connected")
	}
	c.pending[actionID] = ch
	deadline, ok := ctx.Deadline()
	if !ok {
		deadline = time.Now().Add(5 * time.Second)
	}
	_ = conn.SetWriteDeadline(deadline)
	_, err := conn.Write([]byte(FormatAction(out)))
	_ = conn.SetWriteDeadline(time.Time{})
	if err != nil {
		delete(c.pending, actionID)
		c.mu.Unlock()
		return nil, err
	}
	c.mu.Unlock()

	select {
	case resp, ok := <-ch:
		if !ok {
			return nil, errors.New("ami connection closed while waiting for response")
		}
		return resp, nil
	case <-ctx.Done():
		c.mu.Lock()
		delete(c.pending, actionID)
		c.mu.Unlock()
		return nil, ctx.Err()
	}
}

// Snapshot có ActionID riêng: không đối chiếu bằng danh sách rỗng/thiếu khi AMI bị ngắt.
func (c *Client) RequestChannelSnapshot(ctx context.Context) error {
	id := fmt.Sprintf("snapshot-%d", c.seq.Add(1))
	select {
	case c.events <- Message{"Event": "ChannelSnapshotStarted", "ActionID": id}:
	case <-ctx.Done():
		return ctx.Err()
	}
	resp, err := c.sendAction(ctx, map[string]string{"Action": "CoreShowChannels"}, id)
	if err != nil {
		return err
	}
	if resp["Response"] != "Success" {
		return errors.New("channel snapshot rejected")
	}
	return nil
}

func (c *Client) heartbeat(ctx context.Context, conn net.Conn) {
	ticker := time.NewTicker(10 * time.Second)
	defer ticker.Stop()
	for {
		select {
		case <-ctx.Done():
			return
		case <-ticker.C:
			probe, cancel := context.WithTimeout(ctx, 5*time.Second)
			response, err := c.SendAction(probe, map[string]string{"Action": "Ping"})
			cancel()
			if err != nil || response["Response"] != "Success" {
				_ = conn.Close()
				return
			}
		}
	}
}
