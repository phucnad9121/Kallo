package httpapi

import (
	"bytes"
	"encoding/json"
	"mime/multipart"
	"net/http"
	"net/http/httptest"
	"os"
	"strings"
	"testing"
	"time"

	"github.com/phucnad9121/kallo/backend/internal/ai/model"
	"github.com/phucnad9121/kallo/backend/internal/ai/transcribe"
	"github.com/phucnad9121/kallo/backend/internal/auth"
	"github.com/phucnad9121/kallo/backend/internal/domain"
)

const transcriptBody = `{"external_ref":"crm-7","direction":"inbound","transcript":[
	{"speaker":"customer","start":0,"end":2,"text":"số chị là 0912000111"},{"speaker":"agent","start":2,"end":4,"text":"dạ em ghi nhận"}]}`

func (r *aiRig) with(token, method, path, body string) *httptest.ResponseRecorder {
	req := httptest.NewRequest(method, "/api/v1"+path, strings.NewReader(body))
	req.Header.Set("Authorization", "Bearer "+token)
	rec := httptest.NewRecorder()
	r.srv.ServeHTTP(rec, req)
	return rec
}

func (r *aiRig) upload(t *testing.T, fields map[string]string, files map[string][]byte) *httptest.ResponseRecorder {
	t.Helper()
	var buf bytes.Buffer
	mw := multipart.NewWriter(&buf)
	for k, v := range fields {
		_ = mw.WriteField(k, v)
	}
	for k, v := range files {
		f, _ := mw.CreateFormFile(k, "../../evil.sh")
		_, _ = f.Write(v)
	}
	mw.Close()
	tok, _ := r.tm.Sign(auth.Claims{Sub: "u1", TenantID: "t1", Role: "admin"}, time.Hour)
	req := httptest.NewRequest("POST", "/api/v1/ai/analyses", &buf)
	req.Header.Set("Authorization", "Bearer "+tok)
	req.Header.Set("Content-Type", mw.FormDataContentType())
	rec := httptest.NewRecorder()
	r.srv.ServeHTTP(rec, req)
	return rec
}

func field(rec *httptest.ResponseRecorder, key string) string {
	var m map[string]any
	_ = json.Unmarshal(rec.Body.Bytes(), &m)
	v, _ := m[key].(string)
	return v
}

func submit(t *testing.T, r *aiRig) string {
	t.Helper()
	rec := r.call("admin", "t1", "POST", "/ai/analyses", transcriptBody)
	if rec.Code != http.StatusAccepted {
		t.Fatalf("%d %s", rec.Code, rec.Body)
	}
	r.finish(t)
	return field(rec, "analysis_id")
}

// Mọi đường dẫn AI phải coi phân tích của doanh nghiệp khác như không tồn tại.
func TestAIRoutesAreTenantIsolated(t *testing.T) {
	r := newAIRig(t)
	id := submit(t, r)
	for _, c := range [][3]string{
		{"GET", "/ai/analyses/" + id, ""}, {"GET", "/ai/analyses/" + id + "?reveal=true", ""}, {"GET", "/ai/analyses/" + id + "/audio", ""},
		{"PATCH", "/ai/analyses/" + id + "/review", `{"summary":["x"]}`}, {"POST", "/ai/analyses/" + id + "/retry", ""},
		{"POST", "/ai/analyses/" + id + "/widget-token", ""}, {"DELETE", "/ai/analyses/" + id, ""},
	} {
		if rec := r.call("admin", "t2", c[0], c[1], c[2]); rec.Code != http.StatusNotFound {
			t.Errorf("%s %s: %d", c[0], c[1], rec.Code)
		}
	}
	if rec := r.call("admin", "t2", "GET", "/ai/analyses", ""); !strings.Contains(rec.Body.String(), `"total":0`) {
		t.Fatalf("danh sách lẫn doanh nghiệp: %s", rec.Body)
	}
	if rec := r.call("admin", "t1", "GET", "/ai/analyses/"+id, ""); rec.Code != 200 {
		t.Fatal("chủ sở hữu phải còn đọc được")
	}
}

func TestReportEndpoint(t *testing.T) {
	r := newAIRig(t)
	submit(t, r)
	if rec := r.call("supervisor", "t1", "GET", "/ai/reports?tz=420&topic=gi%C3%A1", ""); rec.Code != 200 || !strings.Contains(rec.Body.String(), `"total":1`) {
		t.Fatalf("%d %s", rec.Code, rec.Body)
	}
	if rec := r.call("admin", "t2", "GET", "/ai/reports", ""); !strings.Contains(rec.Body.String(), `"total":0`) {
		t.Fatalf("báo cáo lẫn doanh nghiệp: %s", rec.Body)
	}
	if rec := r.call("agent", "t1", "GET", "/ai/reports", ""); rec.Code != 403 {
		t.Fatalf("got %d", rec.Code)
	}
}

func TestReviewIsStoredBesideOriginal(t *testing.T) {
	r := newAIRig(t)
	id := submit(t, r)
	rec := r.call("agent", "t1", "PATCH", "/ai/analyses/"+id+"/review", `{"entities":[{"id":"e1","value":"0912 000 222"}]}`)
	if rec.Code != 200 || strings.Contains(rec.Body.String(), "0912000222") {
		t.Fatalf("%d %s", rec.Code, rec.Body)
	}
	if rec = r.call("agent", "t1", "PATCH", "/ai/analyses/"+id+"/review", `{"entities":[{"id":"zz"}]}`); rec.Code != 400 {
		t.Fatalf("got %d", rec.Code)
	}
	if rec = r.call("admin", "t1", "POST", "/ai/analyses/"+id+"/retry", `{"from_step":"transcribe"}`); rec.Code != 202 {
		t.Fatalf("%d %s", rec.Code, rec.Body)
	}
	j, _ := r.st.Claim("w", time.Minute)
	if j.FromStep != model.StepAnalyze {
		t.Fatal("bản chữ do web gửi không có ghi âm để chép lại")
	}
	_ = r.st.Complete(*j, model.Findings{}, model.ProfileRef{})
	rec = r.call("admin", "t1", "GET", "/ai/analyses/"+id+"?reveal=true", "")
	if !strings.Contains(rec.Body.String(), "0912000222") || !strings.Contains(rec.Body.String(), "confirmed_by_user") {
		t.Fatalf("chạy lại làm mất bản sửa: %s", rec.Body)
	}
}

func TestWidgetTokenOpensOneAnalysisOnly(t *testing.T) {
	r := newAIRig(t)
	id, other := submit(t, r), submit(t, r)
	view := field(r.call("admin", "t1", "POST", "/ai/analyses/"+id+"/widget-token", ""), "token")
	edit := field(r.call("admin", "t1", "POST", "/ai/analyses/"+id+"/widget-token", `{"can_edit":true,"user":"lan"}`), "token")
	for _, c := range []struct {
		tok, method, path string
		want              int
	}{
		{view, "GET", "/ai/analyses/" + id, 200}, {view, "GET", "/ai/analyses/" + other, 403}, {view, "GET", "/ai/analyses/" + id + "?reveal=true", 403},
		{view, "PATCH", "/ai/analyses/" + id + "/review", 403}, {edit, "PATCH", "/ai/analyses/" + id + "/review", 200},
		{edit, "DELETE", "/ai/analyses/" + id, 401}, {edit, "GET", "/ai/analyses", 401}, {edit, "GET", "/calls", 401},
		{strings.TrimPrefix(edit, widgetTokenPrefix), "GET", "/calls", 401},
	} {
		if rec := r.with(c.tok, c.method, c.path, `{"summary":["đã xem"]}`); rec.Code != c.want {
			t.Errorf("%s %s: %d, muốn %d", c.method, c.path, rec.Code, c.want)
		}
	}
	a, _ := r.st.Get("t1", id)
	if a.Review == nil || a.Review.UpdatedBy != "widget:lan" {
		t.Fatalf("got %+v", a.Review)
	}
	admin, _ := r.tm.Sign(auth.Claims{Sub: id + "|", TenantID: "t1", Role: roleWidgetEditor}, time.Hour)
	if rec := r.with(widgetTokenPrefix+admin, "GET", "/ai/analyses/"+id, ""); rec.Code != 401 {
		t.Fatalf("token đăng nhập không được dùng thay token widget: %d", rec.Code)
	}
}

func TestUploadAudio(t *testing.T) {
	r := newAIRig(t)
	wav := transcribe.EncodeWAV(make([]int16, 8000), 8000)
	rec := r.upload(t, map[string]string{"external_ref": "x1", "direction": "outbound", "known_phones": "0901, 0902"}, map[string][]byte{"audio_caller": wav, "audio_callee": wav})
	if rec.Code != 202 {
		t.Fatalf("%d %s", rec.Code, rec.Body)
	}
	id := field(rec, "analysis_id")
	a, _ := r.st.Get("t1", id)
	if len(a.Audio.Files()) != 3 || len(a.Meta.KnownPhones) != 2 || strings.Contains(a.Audio.Mixed, "evil") {
		t.Fatalf("got %+v", a)
	}
	if rec = r.call("agent", "t1", "GET", "/ai/analyses/"+id+"/audio", ""); rec.Code != 200 || rec.Header().Get("Content-Type") != "audio/wav" {
		t.Fatalf("%d %v", rec.Code, rec.Header())
	}
	if rec = r.call("admin", "t1", "DELETE", "/ai/analyses/"+id, ""); rec.Code != 204 {
		t.Fatalf("got %d", rec.Code)
	}
	for _, f := range a.Audio.Files() {
		if _, err := os.Stat(f); err == nil {
			t.Fatalf("còn file %s", f)
		}
	}
	for name, files := range map[string]map[string][]byte{
		"thiếu một kênh": {"audio_caller": wav}, "không phải âm thanh": {"audio": []byte("#!/bin/sh rm -rf")}, "rỗng": {"audio": {}}, "không có gì": {},
	} {
		if rec := r.upload(t, nil, files); rec.Code != 400 {
			t.Errorf("%s: %d", name, rec.Code)
		}
	}
	if left, _ := os.ReadDir(r.ai.UploadsDir); len(left) != 0 {
		t.Fatalf("file mồ côi: %v", left)
	}
	_ = r.privacy.SavePrivacy("t1", domain.PrivacySettings{AIEnabled: false})
	if rec := r.upload(t, nil, map[string][]byte{"audio": wav}); rec.Code != 403 {
		t.Fatalf("tắt AI mà vẫn nhận: %d", rec.Code)
	}
}

func TestDeleteCallRemovesRecordingInsideFolderOnly(t *testing.T) {
	r := newAIRig(t)
	in, out := r.ai.RecordingsDir+"/9.wav", t.TempDir()+"/secret.wav"
	for _, f := range []string{in, out} {
		_ = os.WriteFile(f, []byte("x"), 0o600)
	}
	for i, f := range []string{in, out} {
		id := []string{"ca", "cb"}[i]
		if _, err := r.ai.AnalyzeCall(domain.CallLog{ID: id, TenantID: "t1", RecordingPath: f}, ""); err != nil {
			t.Fatal(err)
		}
		a, _ := r.st.GetByCall("t1", id)
		if rec := r.call("admin", "t1", "DELETE", "/ai/analyses/"+a.ID, ""); rec.Code != 204 {
			t.Fatalf("got %d", rec.Code)
		}
	}
	if _, err := os.Stat(in); err == nil {
		t.Fatal("ghi âm phải bị xóa")
	}
	if _, err := os.Stat(out); err != nil {
		t.Fatal("không được xóa file ngoài thư mục ghi âm")
	}
}

func TestProfilesAndSettings(t *testing.T) {
	r := newAIRig(t)
	if rec := r.call("admin", "t1", "PUT", "/ai/profiles/clinic", `{"name":"Phòng khám","vocabulary":["soi da"],"is_default":true}`); rec.Code != 200 {
		t.Fatalf("%d %s", rec.Code, rec.Body)
	}
	if rec := r.call("supervisor", "t1", "PUT", "/ai/profiles/clinic", `{"name":"x"}`); rec.Code != 403 {
		t.Fatalf("got %d", rec.Code)
	}
	if rec := r.call("admin", "t1", "PUT", "/ai/profiles/Sai%20Mã", `{"name":"x"}`); rec.Code != 400 {
		t.Fatalf("got %d", rec.Code)
	}
	if rec := r.call("admin", "t1", "DELETE", "/ai/profiles/clinic", ""); rec.Code != 409 {
		t.Fatalf("got %d", rec.Code)
	}
	if rec := r.call("admin", "t2", "GET", "/ai/profiles", ""); strings.Contains(rec.Body.String(), "clinic") {
		t.Fatal("hồ sơ lẫn doanh nghiệp")
	}
	if rec := r.call("admin", "t1", "POST", "/ai/analyses", `{"profile":"nope","transcript":[{"text":"a"}]}`); rec.Code != 400 {
		t.Fatalf("got %d", rec.Code)
	}
	if rec := r.call("admin", "t1", "PUT", "/ai/settings", `{"monthly_budget_usd":5,"retention_days":90,"min_duration_sec":10}`); rec.Code != 200 || !strings.Contains(rec.Body.String(), `"monthly_budget_usd":5`) {
		t.Fatalf("%d %s", rec.Code, rec.Body)
	}
	if rec := r.call("admin", "t1", "PUT", "/ai/settings", `{"retention_days":-1}`); rec.Code != 400 {
		t.Fatalf("got %d", rec.Code)
	}
}
