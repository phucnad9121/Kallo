package ami

import (
	"os"
	"path/filepath"
	"testing"

	"github.com/phucnad9121/kallo/backend/internal/contracts"
)

func TestAttachRecordingWithRealWAV(t *testing.T) {
	// Dùng file WAV 8kHz mono thật đã tạo trong infra/asterisk/sounds/ivr-greeting.wav (1.5 giây)
	src := filepath.Join("..", "..", "..", "infra", "asterisk", "sounds", "ivr-greeting.wav")
	data, err := os.ReadFile(src)
	if err != nil {
		t.Fatalf("read sample wav: %v", err)
	}

	tmpDir := t.TempDir()
	linkedID := "1733900001.1"
	dst := filepath.Join(tmpDir, linkedID+".wav")
	if err := os.WriteFile(dst, data, 0o644); err != nil {
		t.Fatalf("write temp wav: %v", err)
	}

	ended := contracts.CallEnded{
		LinkedId:    linkedID,
		Disposition: "ANSWERED",
	}
	if err := AttachRecording(tmpDir, &ended); err != nil {
		t.Fatalf("AttachRecording failed: %v", err)
	}
	if ended.RecordingPath != dst {
		t.Errorf("RecordingPath = %q, want %q", ended.RecordingPath, dst)
	}
	if ended.Duration != 2 { // 1.5s làm tròn -> 2s
		t.Errorf("Duration = %d, want 2", ended.Duration)
	}
	if ended.Billsec != 2 {
		t.Errorf("Billsec = %d, want 2", ended.Billsec)
	}
}
