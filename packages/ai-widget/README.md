# kallo-insight

Web Component hiện kết quả phân tích cuộc gọi trong bất kỳ trang web nào. Một file, không phụ thuộc thư viện, CSS cách ly trong shadow DOM.

```html
<script src="https://pbx.example.com/sdk/kallo-insight.iife.js"></script>
<kallo-insight analysis-id="ana_01" token-url="/api/kallo-token"></kallo-insight>
<script>
  document.querySelector('kallo-insight').addEventListener('insightConfirmed', (e) => saveToMyApp(e.detail));
</script>
```

| Thuộc tính | Ý nghĩa |
|---|---|
| `analysis-id` | Mã phân tích. Đổi giá trị là widget tải kết quả mới. |
| `token-url` | Endpoint ở web của bạn. Widget gọi `GET token-url?analysis_id=...` kèm cookie. |
| `api-base` | Địa chỉ API, mặc định là `/api/v1` trên máy chủ phát file script. |

Endpoint `token-url` phải kiểm tra người đang đăng nhập có được xem cuộc gọi đó không, rồi dùng API key gọi `POST /api/v1/ai/analyses/{id}/widget-token` với `{"can_edit": true, "user": "..."}` và trả nguyên kết quả về trình duyệt. API key chỉ nằm ở máy chủ.

- `insightConfirmed`: phát khi người dùng bấm xác nhận, `event.detail` là toàn bộ kết quả theo schema `AnalysisResult` trong `contracts/openapi.yaml`. Các giá trị AI chưa chắc phải được xem từng cái trước.
- Đổi giao diện bằng biến CSS `--kallo-insight-accent` và `--kallo-insight-font`.
- Máy chủ Kallo cần cho phép origin của web bạn trong `CORS_ORIGIN`.

Chạy thử với trang CRM mẫu: `KALLO_URL=... KALLO_API_KEY=... npm run demo`.
