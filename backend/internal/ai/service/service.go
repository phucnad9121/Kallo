// Package service là cửa vào của Kallo AI cho phần còn lại của backend: tạo phân tích, đọc kết quả, xóa và
// phát thông báo khi xong. Việc nặng nằm ở tiến trình ai-worker, nối với đây qua bảng ai_jobs.
package service

import (
	"context"
	"errors"
	"fmt"
	"log/slog"
	"os"
	"path/filepath"
	"strings"
	"time"

	"github.com/phucnad9121/kallo/backend/internal/ai/jobs"
	"github.com/phucnad9121/kallo/backend/internal/ai/model"
	"github.com/phucnad9121/kallo/backend/internal/ai/pipeline"
	"github.com/phucnad9121/kallo/backend/internal/ai/review"
	"github.com/phucnad9121/kallo/backend/internal/ai/store"
	"github.com/phucnad9121/kallo/backend/internal/domain"
)

var (
	ErrDisabled = pipeline.ErrDisabled
	ErrNoAudio  = pipeline.ErrNoAudio
)

type Service struct {
	Store         store.Store
	Privacy       pipeline.PrivacySource
	RecordingsDir string                                // ghi âm của tổng đài
	UploadsDir    string                                // file gửi qua API
	AgentName     func(tenantID, agentID string) string // tên nhân viên để đối chiếu tên nhắc trong cuộc gọi, có thể nil
	Logger        *slog.Logger
}

// CheckEnabled trả ErrDisabled khi doanh nghiệp đã tắt AI, và báo lỗi (không cho qua) khi không đọc được cài đặt.
func (s *Service) CheckEnabled(tenantID string) error {
	v, err := s.Privacy.GetPrivacy(tenantID)
	if err != nil {
		return fmt.Errorf("read privacy settings: %w", err)
	}
	if !v.AIEnabled {
		return ErrDisabled
	}
	return nil
}

// CallEnded tự phân tích cuộc gọi vừa xong nếu có ghi âm và đủ dài. Trả false khi bỏ qua.
func (s *Service) CallEnded(c domain.CallLog) (bool, error) {
	if c.RecordingPath == "" {
		return false, nil
	}
	set, err := s.Store.GetSettings(c.TenantID)
	if err != nil {
		return false, err
	}
	if c.Duration < set.MinDurationSec {
		return false, nil
	}
	if err := s.CheckEnabled(c.TenantID); err != nil {
		if errors.Is(err, ErrDisabled) {
			return false, nil
		}
		return false, err
	}
	if _, err := s.Store.GetByCall(c.TenantID, c.ID); err == nil {
		return false, nil // sự kiện lặp lại
	}
	_, err = s.create(c, "")
	return err == nil, err
}

// AnalyzeCall chạy (hoặc chạy lại) một cuộc gọi theo yêu cầu của người dùng.
func (s *Service) AnalyzeCall(c domain.CallLog, profileID string) (model.Analysis, error) {
	if err := s.CheckEnabled(c.TenantID); err != nil {
		return model.Analysis{}, err
	}
	if c.RecordingPath == "" {
		return model.Analysis{}, ErrNoAudio
	}
	a, err := s.Store.GetByCall(c.TenantID, c.ID)
	if errors.Is(err, store.ErrNotFound) {
		return s.create(c, profileID)
	}
	if err != nil {
		return a, err
	}
	if err := s.Store.Requeue(c.TenantID, a.ID, model.StepTranscribe, profileID); err != nil {
		return a, err
	}
	return s.Store.Get(c.TenantID, a.ID)
}

func (s *Service) create(c domain.CallLog, profileID string) (model.Analysis, error) {
	base := strings.TrimSuffix(c.RecordingPath, filepath.Ext(c.RecordingPath))
	a := model.Analysis{
		ID: store.NewID(), TenantID: c.TenantID, Source: model.SourceCall, CallID: c.ID, AgentID: c.AgentID, ProfileID: profileID,
		Status: model.StatusPending, DurationSec: float64(c.Duration), OccurredAt: c.EndedAt.Add(-time.Duration(c.Duration) * time.Second),
		// MixMonitor r() là tiếng người gọi, t() là tiếng người nghe.
		Audio: model.Audio{Mixed: c.RecordingPath, Caller: base + "-in.wav", Callee: base + "-out.wav"},
		Meta:  model.Meta{Direction: c.Direction, Language: "vi"},
	}
	switch c.Direction {
	case model.DirectionInbound:
		a.Meta.KnownPhones = []string{c.Caller}
	case model.DirectionOutbound:
		a.Meta.KnownPhones = []string{c.Callee}
	}
	if s.AgentName != nil {
		if n := s.AgentName(c.TenantID, c.AgentID); n != "" {
			a.Meta.KnownNames = []string{n}
		}
	}
	return a, s.Store.Create(a, nil)
}

// Result dựng kết quả trả ra ngoài; reveal hiện số cá nhân, nơi gọi phải kiểm tra vai trò trước.
func (s *Service) Result(a model.Analysis, reveal bool) (model.Result, error) {
	values, err := s.Store.PersonalValues(a.TenantID, a.ID)
	if err != nil {
		return model.Result{}, err
	}
	return review.Present(a, values, reveal), nil
}

// Delete xóa kết quả, bản chữ và file ghi âm. File chỉ bị xóa khi nằm trong thư mục do Kallo quản lý.
func (s *Service) Delete(tenantID, id string) error {
	a, err := s.Store.Delete(tenantID, id)
	if err != nil {
		return err
	}
	if a.Source != model.SourceCall {
		jobs.RemoveAudio(a, s.Logger)
		return nil
	}
	var failed error
	for _, f := range a.Audio.Files() {
		if !inside(s.RecordingsDir, f) {
			continue
		}
		if err := os.Remove(f); err != nil && !errors.Is(err, os.ErrNotExist) {
			failed = errors.Join(failed, err)
		}
	}
	return failed
}

func inside(dir, path string) bool {
	if dir == "" {
		return false
	}
	rel, err := filepath.Rel(dir, path)
	return err == nil && rel != "." && rel != ".." && !strings.HasPrefix(rel, ".."+string(filepath.Separator))
}

// Announce phát thông báo cho các phân tích vừa xong hoặc vừa hỏng. publish chạy trước khi đánh dấu, nên
// backend tắt giữa chừng thì phát lại chứ không mất.
func (s *Service) Announce(publish func(tenantID string, r model.Result)) {
	finished, err := s.Store.Unnotified(50)
	if err != nil {
		s.Logger.Error("list finished ai jobs failed", "error", err)
		return
	}
	for _, f := range finished {
		a, err := s.Store.Get(f.TenantID, f.AnalysisID)
		if err == nil {
			var r model.Result
			if r, err = s.Result(a, false); err == nil {
				publish(f.TenantID, r)
			}
		}
		if err != nil && !errors.Is(err, store.ErrNotFound) {
			s.Logger.Error("read finished ai analysis failed", "analysis_id", f.AnalysisID, "error", err)
			continue
		}
		if err := s.Store.MarkNotified(f.JobID); err != nil {
			s.Logger.Error("mark ai job notified failed", "error", err)
		}
	}
}

// Watch gọi Announce đều đặn tới khi ctx bị hủy.
func (s *Service) Watch(ctx context.Context, publish func(tenantID string, r model.Result)) {
	t := time.NewTicker(time.Second)
	defer t.Stop()
	for {
		select {
		case <-ctx.Done():
			return
		case <-t.C:
			s.Announce(publish)
		}
	}
}
