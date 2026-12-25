package ami

import (
	"bufio"
	"errors"
	"io"
	"sort"
	"strings"
)

// Message biểu diễn một gói tin AMI (Event hoặc Response) dạng Key: Value.
type Message map[string]string

// ReadMessage đọc một gói tin AMI kết thúc bằng dòng trống (\r\n\r\n hoặc \n\n).
func ReadMessage(r *bufio.Reader) (Message, error) {
	msg := make(Message)
	for {
		line, err := r.ReadString('\n')
		if err != nil && !errors.Is(err, io.EOF) {
			return nil, err
		}
		trimmed := strings.TrimRight(line, "\r\n")
		if trimmed == "" {
			if len(msg) > 0 {
				return msg, nil
			}
			if errors.Is(err, io.EOF) {
				return nil, io.EOF
			}
			continue
		}
		// Bỏ qua dòng banner chào của Asterisk ("Asterisk Call Manager/...")
		if idx := strings.IndexByte(trimmed, ':'); idx > 0 {
			key := strings.TrimSpace(trimmed[:idx])
			val := strings.TrimSpace(trimmed[idx+1:])
			msg[key] = val
		}
		if errors.Is(err, io.EOF) {
			if len(msg) > 0 {
				return msg, nil
			}
			return nil, io.EOF
		}
	}
}

// ParseStream đọc toàn bộ chuỗi sự kiện AMI từ một io.Reader.
func ParseStream(r io.Reader) ([]Message, error) {
	br := bufio.NewReader(r)
	var out []Message
	for {
		msg, err := ReadMessage(br)
		if errors.Is(err, io.EOF) {
			return out, nil
		}
		if err != nil {
			return nil, err
		}
		out = append(out, msg)
	}
}

// FormatAction đóng gói một lệnh AMI Action thành chuỗi chuẩn kết thúc bằng \r\n\r\n.
func FormatAction(fields map[string]string) string {
	keys := make([]string, 0, len(fields))
	for k := range fields {
		keys = append(keys, k)
	}
	sort.Strings(keys)

	var b strings.Builder
	// Đưa Action lên dòng đầu tiên nếu có
	if act, ok := fields["Action"]; ok {
		b.WriteString("Action: ")
		b.WriteString(act)
		b.WriteString("\r\n")
	}
	for _, k := range keys {
		if k == "Action" {
			continue
		}
		b.WriteString(k)
		b.WriteString(": ")
		b.WriteString(oneLine.Replace(fields[k]))
		b.WriteString("\r\n")
	}
	b.WriteString("\r\n")
	return b.String()
}

// oneLine bỏ ký tự xuống dòng trong giá trị để dữ liệu người dùng không chèn được lệnh AMI khác.
var oneLine = strings.NewReplacer("\r", " ", "\n", " ")
