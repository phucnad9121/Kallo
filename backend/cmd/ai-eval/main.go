// ai-eval chấm Kallo AI trên bộ cuộc gọi mẫu: chạy đúng pipeline thật với từng lựa chọn chép lời và LLM rồi in
// bảng so sánh. Dùng: make ai-eval, xem -h để đổi model.
package main

import (
	"context"
	"crypto/sha256"
	"errors"
	"flag"
	"fmt"
	"os"
	"slices"
	"strings"
	"time"

	"github.com/phucnad9121/kallo/backend/internal/ai/analyze"
	"github.com/phucnad9121/kallo/backend/internal/ai/evaluate"
	"github.com/phucnad9121/kallo/backend/internal/ai/model"
	"github.com/phucnad9121/kallo/backend/internal/ai/pipeline"
	"github.com/phucnad9121/kallo/backend/internal/ai/profile"
	"github.com/phucnad9121/kallo/backend/internal/ai/provider"
	"github.com/phucnad9121/kallo/backend/internal/ai/review"
	"github.com/phucnad9121/kallo/backend/internal/ai/store"
	"github.com/phucnad9121/kallo/backend/internal/ai/transcribe"
	"github.com/phucnad9121/kallo/backend/internal/ai/usage"
	"github.com/phucnad9121/kallo/backend/internal/config"
	"github.com/phucnad9121/kallo/backend/internal/repository"
)

// cached nhớ kết quả chép lời để so nhiều LLM trên cùng một bản chữ mà không trả tiền lại.
type cached struct {
	transcribe.Transcriber
	memo map[[32]byte]transcribe.Response
}

func (c cached) Transcribe(ctx context.Context, r transcribe.Request) (transcribe.Response, error) {
	key := sha256.Sum256([]byte(c.Model() + "|" + r.Language + "|" + r.Prompt + "|" + string(r.Audio)))
	if v, ok := c.memo[key]; ok {
		return v, nil
	}
	v, err := c.Transcriber.Transcribe(ctx, r)
	if err == nil {
		c.memo[key] = v
	}
	return v, err
}

// noLLM: chỉ đo chép lời, không gọi và không trả tiền LLM.
const noLLM = "none"

type skipLLM struct{ analyze.LanguageModel }

func (skipLLM) Complete(context.Context, analyze.Prompt) (analyze.Completion, error) {
	return analyze.Completion{}, provider.Permanent(errors.New("skipped"))
}

type option struct {
	stt, llm string
	vocab    bool
}

func main() {
	cfg := config.Load()
	dir := flag.String("dir", "../samples/ai", "thư mục mẫu")
	stts := flag.String("stt", cfg.STTModel, "các model chép lời, cách nhau dấu phẩy")
	llms := flag.String("llm", cfg.LLMModel, "các LLM, cách nhau dấu phẩy; none = chỉ đo chép lời")
	vocab := flag.String("vocab", "on", "từ vựng của hồ sơ: on | off | both")
	repeat := flag.Int("repeat", 1, "số lần chạy LLM trên mỗi mẫu")
	only := flag.String("only", "", "chỉ chạy mẫu có tên chứa chuỗi này")
	verbose := flag.Bool("v", false, "in bản chữ và kết luận")
	flag.Parse()

	samples, err := evaluate.Load(*dir)
	samples = slices.DeleteFunc(samples, func(s evaluate.Sample) bool { return !strings.Contains(s.Name, *only) })
	if err != nil || len(samples) == 0 {
		fmt.Fprintf(os.Stderr, "không có mẫu nào kèm ghi âm trong %s (%v). Tạo bằng scripts/make-ai-samples.ps1\n", *dir, err)
		os.Exit(1)
	}
	sttList, llmList := strings.Split(*stts, ","), strings.Split(*llms, ",")
	vocabs := map[string][]bool{"on": {true}, "off": {false}, "both": {true, false}}[*vocab]
	if vocabs == nil {
		fmt.Fprintln(os.Stderr, "-vocab phải là on, off hoặc both")
		os.Exit(2)
	}
	// So chép lời với LLM đầu tiên, rồi so các LLM còn lại trên bản chữ của lựa chọn chép lời đầu tiên.
	var options []option
	for _, s := range sttList {
		for _, v := range vocabs {
			options = append(options, option{s, llmList[0], v})
		}
	}
	for _, l := range llmList[1:] {
		options = append(options, option{sttList[0], l, vocabs[0]})
	}

	memo := map[[32]byte]transcribe.Response{}
	var notes []string
	fmt.Printf("%d mẫu, mỗi mẫu %d lần\n\n", len(samples), *repeat)
	fmt.Println("| Chép lời | Từ vựng | LLM | Sai từ | Giá trị đúng | Sai có cảnh báo | Sai KHÔNG cảnh báo | Cảnh báo đúng/thừa | Tiêu chí sai/bỏ trống | Hỏng | USD/giờ gọi | Giây/cuộc |")
	fmt.Println("|---|---|---|---|---|---|---|---|---|---|---|---|")
	bad := false
	for _, o := range options {
		var total evaluate.Score
		n := 0
		for i := 0; i < *repeat; i++ {
			for _, s := range samples {
				got, res := run(cfg, o, s, memo)
				total.Add(got)
				n++
				if *verbose {
					print(s, res)
				}
			}
		}
		perHour := 0.0
		if total.AudioMinutes > 0 {
			perHour = total.CostUSD / total.AudioMinutes * 60
		}
		v := "không"
		if o.vocab {
			v = "có"
		}
		wer := "--" // không mẫu nào chép lời được
		if total.Words > 0 {
			wer = fmt.Sprintf("%.1f%%", total.WER())
		}
		fmt.Printf("| %s | %s | %s | %s | %d/%d | %d | %d | %d/%d, thừa %d | %d, %d / %d | %d | %.4f | %.1f |\n", o.stt, v, o.llm, wer, total.Found, total.Expected,
			total.Flagged, total.Unflagged, total.AlertsFound, total.AlertsExpected, total.AlertsExtra, total.CriteriaWrong, total.CriteriaBlank, total.Criteria, total.Failed, perHour, total.Seconds/float64(n))
		for _, x := range total.Notes {
			notes = append(notes, fmt.Sprintf("[%s, từ vựng %s, %s] %s", o.stt, v, o.llm, x))
		}
		bad = bad || total.Unflagged > 0 || total.Failed > 0
	}
	fmt.Println()
	for _, x := range notes {
		fmt.Println("- " + x)
	}
	if bad {
		os.Exit(1)
	}
}

// run cho một mẫu đi qua đúng pipeline thật, dữ liệu chỉ nằm trong bộ nhớ.
func run(cfg config.Config, o option, s evaluate.Sample, memo map[[32]byte]transcribe.Response) (evaluate.Score, model.Result) {
	st, prices := store.NewMemory(), usage.DefaultPrices()
	p := profile.Default()
	p.ID, p.IsDefault = "eval", true
	if o.vocab {
		p.Vocabulary = s.Vocabulary
	}
	if _, err := st.SaveProfile("eval", p); err != nil {
		return evaluate.Score{Failed: 1}, model.Result{}
	}
	a := model.Analysis{ID: store.NewID(), TenantID: "eval", Source: model.SourceUpload, OccurredAt: s.OccurredAt,
		Audio: model.Audio{Mixed: s.Base + ".wav", Caller: s.Base + "-in.wav", Callee: s.Base + "-out.wav"},
		Meta:  model.Meta{Direction: s.Direction, Language: "vi", KnownPhones: s.KnownPhones}}
	_ = st.Create(a, nil)
	var llm analyze.LanguageModel = analyze.NewClient(cfg.LLMBaseURL, cfg.LLMAPIKey, o.llm)
	if o.llm == noLLM {
		llm = skipLLM{llm}
	}
	pl := pipeline.Pipeline{Store: st, Privacy: repository.NewMemoryPrivacyStore(), Prices: prices, Now: time.Now,
		STT:      cached{transcribe.NewClient(cfg.STTBaseURL, cfg.STTAPIKey, o.stt), memo},
		Analyzer: analyze.Analyzer{LLM: llm, Prices: prices}}
	j, err := st.Claim("eval", time.Hour)
	if err != nil || j == nil {
		return evaluate.Score{Failed: 1}, model.Result{}
	}
	var spent time.Duration
	for try := 0; ; try++ {
		begin := time.Now()
		err = pl.Run(context.Background(), *j)
		spent = time.Since(begin)
		if err == nil || provider.IsPermanent(err) || try == 6 {
			break
		}
		wait := max(provider.RetryAfter(err), 3*time.Second)
		fmt.Fprintf(os.Stderr, "%s: %v, đợi %s\n", s.Name, err, wait)
		time.Sleep(wait)
	}
	if err != nil {
		_ = st.Fail(*j, pipeline.Code(err), err.Error())
	}
	done, _ := st.Get("eval", a.ID)
	values, _ := st.PersonalValues("eval", a.ID)
	res := review.Present(done, values, true)
	score := evaluate.Grade(s, res)
	if o.llm == noLLM && score.Words > 0 {
		score = evaluate.Score{Words: score.Words, WordErrors: score.WordErrors}
	}
	used, _ := st.Usage("eval", time.Time{})
	score.CostUSD, score.Seconds, score.AudioMinutes = used.CostUSD, spent.Seconds(), done.DurationSec/60
	return score, res
}

func print(s evaluate.Sample, r model.Result) {
	fmt.Fprintf(os.Stderr, "\n=== %s (%s)\n", s.Name, r.Status)
	for _, g := range r.Segments {
		fmt.Fprintf(os.Stderr, "%6.2f %s: %s\n", g.Start, g.Speaker, g.Text)
	}
	for _, x := range r.Summary {
		fmt.Fprintln(os.Stderr, "  tóm tắt:", x.Text, x.Evidence)
	}
	fmt.Fprintln(os.Stderr, "  nhu cầu:", r.CustomerIntent, "| cảm xúc:", r.Sentiment, "| chủ đề:", r.Topics)
	for _, x := range r.ActionItems {
		fmt.Fprintln(os.Stderr, "  việc:", x.Owner, x.Text, x.Due)
	}
	for _, x := range r.Alerts {
		fmt.Fprintln(os.Stderr, "  cảnh báo:", x.Type, x.At, x.Reason)
	}
	for _, x := range r.Scorecard {
		fmt.Fprintln(os.Stderr, "  tiêu chí:", x.Key, x.Result, x.Reason)
	}
}
