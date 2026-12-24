package ai

import (
	"context"
	"os"
	"strings"
)

// NewPipelineHandler nối trọn luồng STT (Groq Whisper) -> Ghép 2 chiều (nếu có) -> LLM phân tích.
func NewPipelineHandler(stt *GroqSTTClient, llm *LLMClient) Handler {
	return func(ctx context.Context, task AnalyzeTask) (Insight, error) {
		base := strings.TrimSuffix(task.RecordingPath, ".wav")
		inFile := base + "-in.wav"
		outFile := base + "-out.wav"

		var (
			transcript string
			segments   []Segment
		)

		if fileHasAudio(inFile) && fileHasAudio(outFile) {
			inRes, err := stt.Transcribe(ctx, inFile)
			if err != nil {
				return Insight{}, err
			}
			outRes, err := stt.Transcribe(ctx, outFile)
			if err != nil {
				return Insight{}, err
			}
			segments = MergeDualChannel(inRes.Segments, outRes.Segments)
			transcript = FormatDialogue(segments)
		} else {
			res, err := stt.Transcribe(ctx, task.RecordingPath)
			if err != nil {
				return Insight{}, err
			}
			segments = res.Segments
			transcript = res.Text
		}

		if task.RedactPII {
			transcript = RedactPII(transcript)
			segments = redactSegments(segments)
		}

		analysis, err := llm.AnalyzeTranscript(ctx, transcript)
		if err != nil {
			return Insight{}, err
		}

		return Insight{
			Transcript:     transcript,
			Segments:       segments,
			Summary:        analysis.Summary,
			CustomerIntent: analysis.CustomerIntent,
			Sentiment:      analysis.Sentiment,
			Topics:         analysis.Topics,
			ActionItems:    analysis.ActionItems,
			AgentScore:     analysis.AgentScore,
			AgentFeedback:  analysis.AgentFeedback,
		}, nil
	}
}

func fileHasAudio(path string) bool {
	info, err := os.Stat(path)
	return err == nil && !info.IsDir() && info.Size() > 44
}
