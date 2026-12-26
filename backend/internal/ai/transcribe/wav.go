package transcribe

import (
	"encoding/binary"
	"errors"
	"os"
)

// ErrNotPCM: file không phải WAV PCM 16 bit, phải gửi nguyên file cho dịch vụ chép lời.
var ErrNotPCM = errors.New("not a 16-bit PCM wav file")

// Audio là âm thanh PCM 16 bit đã tách kênh.
type Audio struct {
	Rate     int
	Channels [][]int16
}

// Seconds trả thời lượng.
func (a Audio) Seconds() float64 {
	if a.Rate == 0 || len(a.Channels) == 0 {
		return 0
	}
	return float64(len(a.Channels[0])) / float64(a.Rate)
}

// ReadWAV đọc file WAV PCM 16 bit, một hoặc hai kênh.
func ReadWAV(path string) (Audio, error) {
	raw, err := os.ReadFile(path)
	if err != nil {
		return Audio{}, err
	}
	return ParseWAV(raw)
}

// ParseWAV đọc các khối RIFF. Kích thước khối data có thể sai khi tổng đài ghi dở nên được giới hạn theo file.
func ParseWAV(raw []byte) (Audio, error) {
	if len(raw) < 12 || string(raw[:4]) != "RIFF" || string(raw[8:12]) != "WAVE" {
		return Audio{}, ErrNotPCM
	}
	var a Audio
	channels := 0
	for p := 12; p+8 <= len(raw); {
		id, size := string(raw[p:p+4]), int(binary.LittleEndian.Uint32(raw[p+4:p+8]))
		body := p + 8
		switch id {
		case "fmt ":
			if body+16 > len(raw) {
				return Audio{}, ErrNotPCM
			}
			format, bits := binary.LittleEndian.Uint16(raw[body:]), binary.LittleEndian.Uint16(raw[body+14:])
			// 0xFFFE (extensible) dùng cho PCM nhiều kênh do một số phần mềm ghi.
			if (format != 1 && format != 0xFFFE) || bits != 16 {
				return Audio{}, ErrNotPCM
			}
			channels = int(binary.LittleEndian.Uint16(raw[body+2:]))
			a.Rate = int(binary.LittleEndian.Uint32(raw[body+4:]))
		case "data":
			if channels < 1 || channels > 2 || a.Rate <= 0 {
				return Audio{}, ErrNotPCM
			}
			end := body + size
			if end > len(raw) || size == 0 || end < body {
				end = len(raw)
			}
			frames := (end - body) / (2 * channels)
			a.Channels = make([][]int16, channels)
			for c := range a.Channels {
				a.Channels[c] = make([]int16, frames)
				for i := 0; i < frames; i++ {
					a.Channels[c][i] = int16(binary.LittleEndian.Uint16(raw[body+2*(i*channels+c):]))
				}
			}
			return a, nil
		}
		if size < 0 || body+size < body {
			break
		}
		p = body + size + size%2
	}
	return Audio{}, ErrNotPCM
}

// EncodeWAV ghi một kênh PCM 16 bit thành file WAV.
func EncodeWAV(samples []int16, rate int) []byte {
	n := len(samples) * 2
	b := make([]byte, 44+n)
	copy(b, "RIFF")
	binary.LittleEndian.PutUint32(b[4:], uint32(36+n))
	copy(b[8:], "WAVEfmt ")
	binary.LittleEndian.PutUint32(b[16:], 16)
	binary.LittleEndian.PutUint16(b[20:], 1)
	binary.LittleEndian.PutUint16(b[22:], 1)
	binary.LittleEndian.PutUint32(b[24:], uint32(rate))
	binary.LittleEndian.PutUint32(b[28:], uint32(rate*2))
	binary.LittleEndian.PutUint16(b[32:], 2)
	binary.LittleEndian.PutUint16(b[34:], 16)
	copy(b[36:], "data")
	binary.LittleEndian.PutUint32(b[40:], uint32(n))
	for i, s := range samples {
		binary.LittleEndian.PutUint16(b[44+2*i:], uint16(s))
	}
	return b
}
