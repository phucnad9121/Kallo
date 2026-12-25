package ami

import (
	"strings"
	"os"
	"path/filepath"
	"testing"
)

func TestParseStreamFixtures(t *testing.T) {
	pattern := filepath.Join("..", "..", "..", "testdata", "ami", "*.ami")
	files, err := filepath.Glob(pattern)
	if err != nil {
		t.Fatalf("glob fixtures: %v", err)
	}
	if len(files) != 6 {
		t.Fatalf("expected 6 AMI fixture files, got %d", len(files))
	}

	for _, file := range files {
		t.Run(filepath.Base(file), func(t *testing.T) {
			f, err := os.Open(file)
			if err != nil {
				t.Fatalf("open %s: %v", file, err)
			}
			defer f.Close()

			msgs, err := ParseStream(f)
			if err != nil {
				t.Fatalf("ParseStream failed: %v", err)
			}
			if len(msgs) < 5 {
				t.Fatalf("expected >= 5 events in %s, got %d", file, len(msgs))
			}
			for i, m := range msgs {
				if m["Event"] == "" {
					t.Errorf("message %d missing Event key", i)
				}
				if m["Linkedid"] == "" {
					t.Errorf("message %d (%s) missing Linkedid", i, m["Event"])
				}
				if m["Secret"] != "" || m["Password"] != "" {
					t.Errorf("message %d leaks Secret/Password", i)
				}
			}
		})
	}
}

func TestFormatActionStripsNewlines(t *testing.T) {
	out := FormatAction(map[string]string{"Action": "DBPut", "Val": "spam\r\n\r\nAction: Command"})
	if strings.Count(out, "\r\n") != 3 {
		t.Fatalf("value injected extra lines: %q", out)
	}
}
