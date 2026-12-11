package ami

import (
	"encoding/binary"
	"errors"
	"math"
	"os"
	"path/filepath"

	"github.com/phucnad9121/kallo/backend/internal/contracts"
)

// WAVDuration đọc header RIFF/WAVE của file .wav và tính thời lượng (giây).
func WAVDuration(filePath string) (int, error) {
	f, err := os.Open(filePath)
	if err != nil {
		return 0, err
	}
	defer f.Close()

	var hdr [44]byte
	if _, err := f.Read(hdr[:]); err != nil {
		return 0, err
	}
	if string(hdr[0:4]) != "RIFF" || string(hdr[8:12]) != "WAVE" {
		return 0, errors.New("not a valid RIFF/WAVE file")
	}
	byteRate := binary.LittleEndian.Uint32(hdr[28:32])
	dataSize := binary.LittleEndian.Uint32(hdr[40:44])
	if byteRate == 0 {
		return 0, errors.New("invalid WAV byte rate")
	}
	return int(math.Round(float64(dataSize) / float64(byteRate))), nil
}

// AttachRecording kiểm tra file ghi âm <linked_id>.wav trong recDir và gắn đường dẫn + thời lượng vào CallEnded.
func AttachRecording(recDir string, ended *contracts.CallEnded) error {
	if ended == nil || ended.LinkedId == "" {
		return nil
	}
	candidate := filepath.Join(recDir, ended.LinkedId+".wav")
	info, err := os.Stat(candidate)
	if err != nil || info.IsDir() {
		return nil
	}
	dur, err := WAVDuration(candidate)
	if err != nil {
		return err
	}
	ended.RecordingPath = candidate
	if dur > 0 {
		ended.Duration = dur
		if ended.Disposition == "ANSWERED" && ended.Billsec == 0 {
			ended.Billsec = dur
		}
	}
	return nil
}
