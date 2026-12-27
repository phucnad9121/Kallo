# UX-UPGRADE: Nâng cấp giao diện Kallo

> Dành cho coding agent. Đặt ở **gốc repo**, không đặt trong `docs/` (thư mục này đã đủ 5/5 file theo `docs-lint`).
> Đối chiếu với nhánh `dev` (`492f606`) ngày 27/12/2026. Code có thể đã đổi: tìm theo **tên hàm**, và xác nhận hiện trạng còn đúng trước khi sửa.
> Nhãn: **[UI]** đã thấy trên màn hình, **[CODE]** suy ra từ code, **[BE]** cần sửa backend.

## 1. Mục tiêu

Nhân viên trực tổng đài nghe, gọi, ghi chú với ít thao tác nhất và **không mất dữ liệu**. Không viết lại hệ thống.

Thứ tự ưu tiên: đúng dữ liệu > không rớt hoặc lỡ cuộc gọi > ít thao tác > nhất quán > đẹp.

## 2. Ràng buộc

- Tuân thủ `CLAUDE.md` gốc và `packages/dashboard/CLAUDE.md`. **Không đổi bộ nhận diện.**
- Không thêm dependency khi chưa được duyệt.
- Việc **[BE]**: trình bày thiết kế, chờ duyệt rồi mới làm. Bảng mới có `tenant_id`, thêm migration với số kế tiếp trong `backend/migrations/` (mới nhất là `013`). Sửa `contracts/openapi.yaml` rồi chạy `mingw32-make gen`, không sửa file sinh ra.
- Mỗi lần làm **một mã việc**, diff nhỏ. Tách nhánh từ `dev`; mỗi commit một PR vào `dev`; không tự merge. Xong một mã thì dừng chờ duyệt.
- Không đưa mã việc vào commit message (quy tắc của `CLAUDE.md`).
- Không tạo thêm file tài liệu. Tiến độ đánh dấu ở mục 7.
- Không gọi ra số thật khi test. Dùng máy nhánh nội bộ hoặc số 600. Dữ liệu thử phải tự dọn.

## 3. Dùng lại những phần đã có

| Cần gì | Dùng |
| --- | --- |
| Đổi lỗi API sang tiếng Việt | `errorText()` trong `api/client.ts`; câu mới thêm vào `ERROR_VI` |
| Bộ lọc trên URL | `components/ai/filter.ts` và `InsightsView.vue` |
| Tên kết quả cuộc gọi, số ẩn | `dispositionLook`, `hasNumber`, `partyLabel` trong `components/ui/disposition.ts` |
| Tên nhân viên từ mã hoặc số máy | `composables/useAgentNames.ts` |
| Tra khách theo số (`84`, `+84`, `0`) | `samePhone`, `findByPhone` trong `WorkspaceView.vue`; tách ra dùng chung khi trang khác cần |
| Bỏ dấu tiếng Việt | cách làm trong `components/ai/ProfileEditor.vue`; tách ra dùng chung khi cần |
| Nút icon, nhóm nút chọn, biểu đồ | `IconButton`, `SegmentedControl`, `ChartContainer`, `axis.ts` trong `components/ui/` |

Giữ nguyên: cuộc gọi nằm trong store `softphone`, không phụ thuộc trang đang mở; popup cuộc gọi đến ở mọi trang; kiểm tra micro và mạng; chống kết nối hai lần; bố cục mobile của bảng cuộc gọi.

## 4. Việc cần làm

### Đã xong, không làm lại

- **P0-2 Danh bạ khách dùng chung:** đã chọn hướng lưu trong Kallo. Có bảng `customers`, `customer_notes`, API `/customers`; dữ liệu cũ trong trình duyệt tự chuyển lên và vẫn giữ bản gốc; đã bỏ khách mẫu. Còn thiếu: xem P1-8.
- **P1-4 Lịch sử của khách:** đã gọi API theo số của khách ở cả hai chiều, lấy 10 cuộc mới nhất, tự tải lại sau cuộc gọi. Còn thiếu nút "Xem tất cả": làm cùng P1-3.
- **Một phần P0-3:** việc đã gọi lại lưu ở bảng `callback_done`; cuộc giấu số không còn trong danh sách.
- **Một phần P0-4:** Đăng nhập, Máy nhánh, Hàng đợi, Bàn làm việc và phần nghe lén ở Giám sát đã báo lỗi bằng `errorText()`.
- **Một phần P2-1:** số liệu theo ngày tính theo giờ Việt Nam; giờ cao điểm đủ 24 giờ; "SLA hàng đợi" đổi thành "SLA tổng đài" cho đúng cách tính.
- **Khác:** số máy nhánh chỉ nhận 100 đến 199, đúng khoảng dialplan gọi được.

### P0: Sai hoặc mất dữ liệu

**P0-1. Ghi chú có thể lưu nhầm khách** [CODE] `WorkspaceView.vue`
- Hiện trạng: `noteDraft` dùng chung cho mọi khách. Khi có cuộc gọi đến, `watch(activeRemoteNumber)` tự đổi `selectedId`, còn nội dung đang gõ giữ nguyên. Bấm Lưu là ghi vào khách mới, và ghi chú đã lưu hiện cho mọi nhân viên. Chuyển trang thì mất bản nháp.
- Sửa: lưu nháp theo từng `customer.id` trong store. Đang gõ dở mà có cuộc gọi đến thì vẫn mở hồ sơ người gọi, nháp của khách cũ còn nguyên. Xóa nháp khi đăng xuất.
- Đạt khi: gõ nháp cho A, nhận cuộc gọi từ B, ô của B trống; quay lại A thấy nháp; đổi trang rồi quay lại vẫn còn.

**P0-3. Hàng chờ gọi lại chưa đúng việc** [CODE] [BE] `callbacks.go`, `WorkspaceView.vue`
- Hiện trạng: chỉ xét 200 cuộc gần nhất nên cuộc nhỡ cũ biến mất. Mọi cuộc không nghe đều bị tính, kể cả gọi ra và nội bộ. Khách gọi nhỡ 3 lần thành 3 mục.
- Sửa: chỉ lấy cuộc **gọi vào** (`direction = inbound`) bị nhỡ, lọc ngay trong câu truy vấn; gộp theo số ("3 lần, gần nhất 14:05"); tự hoàn thành khi đã nói chuyện lại được với số đó.
- Giao diện: đây là việc chung, **không phải** của khách đang chọn. Đưa ra khỏi tab hồ sơ thành hàng chờ riêng, hiện tên khách nếu có trong danh bạ.
- Lưu ý: dữ liệu dev hiện chỉ có cuộc `internal`, nên sau khi sửa danh sách sẽ trống. Cần tự tạo dữ liệu gọi vào để thử.

**P0-4. Lỗi bị giấu** [CODE]
- `setAgentStatus` trong `stores/softphone.ts`: đổi giao diện trước rồi nuốt lỗi. Nhân viên tưởng đang Tạm nghỉ nhưng máy vẫn có thể đổ chuông.
- `setStatus` trong `RealtimeView.vue`: không có `catch`, lỗi không hiện ra.
- `completeCallback`, `loadCallbacks`, `loadCustomerCalls`; các `.catch(() => [])` ở `HomeView`, `StatsView`, `BlacklistView`, `TrunksRoutingPanel`, `RingGroupsPanel`, `TenantsPanel`; `GreetingPanel`: lỗi API trông giống "không có dữ liệu", số 0 hoặc đã thành công.
- `CallsView.load()` không bắt lỗi và không có trạng thái tải: lúc chờ hiện "Không có cuộc gọi phù hợp".
- Sửa: thao tác ghi lỗi thì hoàn tác và báo; vùng đọc lỗi thì hiện "Không tải được" kèm nút **Thử lại**. Phân biệt đang tải, rỗng, lỗi, không có quyền.

**P0-5. Nhân viên đổi được trạng thái của máy khác** [CODE] [BE] `agent_status.go`
- Hiện trạng: `POST /agents/status` nhận bất kỳ `extension` nào trong tenant từ vai trò `agent`. Đổi nhầm hoặc cố ý đều làm đồng nghiệp ngừng nhận cuộc gọi.
- Sửa: vai trò `agent` chỉ đổi được máy được gán cho mình, theo cách `voice_token.go` đang làm. Làm trước P1-5.

### P1: Tốn thao tác ở việc hằng ngày

**P1-1. Gọi khi chưa kết nối máy nhánh** [UI] `WorkspaceView.vue`, `stores/softphone.ts`
- Hiện trạng: bấm "Gọi khách hàng" lúc Offline chỉ hiện lỗi "Hãy kết nối máy nhánh..." ở khung Điện thoại. Phải bấm Kết nối, đợi, rồi bấm Gọi lại: **3 lần bấm**. Tải lại trang cũng phải kết nối lại.
- Sửa:
  1. Bấm Gọi khi Offline: tự kết nối rồi gọi tiếp, nút hiện "Đang kết nối...". Kết nối lỗi thì báo ngay cạnh nút và **không** tự gọi về sau.
  2. Tự kết nối khi vào ứng dụng, nếu lần trước đang kết nối và người dùng không chủ động ngắt.
  3. Tài khoản `agent` không phải nhập số máy nhánh: gửi rỗng thì `/voice-token` trả về máy được gán. Ô nhập hiện mặc định `101`, nên nhân viên được gán máy khác mà bấm Kết nối ngay sẽ bị từ chối (403).
- Rủi ro phải xử lý: mở nhiều tab chỉ một tab giữ kết nối; trình duyệt chặn âm báo khi chưa có tương tác; đăng xuất không được tự nối lại.
- Đạt khi: gọi từ trạng thái Offline chỉ cần **1 lần bấm**.

**P1-2. Điều khiển cuộc gọi chỉ có ở Bàn làm việc** [CODE] `AppLayout.vue`
- Hiện trạng: sang trang khác khi đang gọi chỉ còn đồng hồ nhỏ trên thanh đầu; muốn tắt mic hay cúp máy phải quay lại. Không có cảnh báo khi đóng hoặc tải lại tab giữa cuộc gọi. Popup cuộc gọi đến không tra tên trong danh bạ.
- Sửa: thanh cuộc gọi nổi ở mọi trang trừ Bàn làm việc: tên hoặc số, thời lượng, tắt mic, giữ máy, kết thúc, mở hồ sơ. Xếp chồng cùng thông báo khách chờ video đang có, không đè nhau. Thêm `beforeunload` **chỉ khi** đang có cuộc gọi. Popup dùng chung hàm tra khách (đưa danh bạ vào store).

**P1-3. Lịch sử cuộc gọi khó tra** [UI] + [CODE] `CallsView.vue`
- Hiện trạng: gần 200 trang mà chỉ có Trước và Sau; **không lọc được theo ngày** dù API đã có `since`, `until`. Trạng thái có hai bộ điều khiển trùng nhau. Chỉ ô tìm trên thanh đầu đưa số lên URL (`?q=`); các bộ lọc khác mất khi xem chi tiết rồi quay lại. Bộ lọc chiếm gần hết màn hình đầu, chỉ thấy 3 dòng. Muốn nghe phải rời danh sách.
- Sửa:
  1. Lọc ngày: Hôm nay, 7 ngày, 30 ngày, tùy chọn. Dùng lại cách làm của `filter.ts`.
  2. Đưa mọi bộ lọc và số trang lên URL; Back giữ nguyên bộ lọc, trang, vị trí cuộn. Link `?q=` cũ vẫn chạy.
  3. Gộp thành **một hàng**: ô số, ngày, trạng thái, Xóa lọc. Bỏ nút "Lọc dữ liệu", tự lọc sau 300 ms.
  4. Bấm vào dòng mở panel bên phải: nghe ghi âm, tóm tắt AI, nút Gọi lại. Giữ trang chi tiết để gửi link.
  5. Chọn 15, 50, 100 dòng; cho nhập số trang.
  6. Hồ sơ khách ở Bàn làm việc có "Xem tất cả" mở trang này đã lọc theo số.
- [BE] tùy chọn: API so khớp **chính xác** số gọi. Tìm một phần số ở cả hai chiều cần sửa API. Mỗi lần đổi trang đang gọi 4 request; chỉ tải lại số đếm khi bộ lọc đổi.
- Đạt khi: ở cửa sổ 1528x784 thấy ít nhất 8 dòng mà không cuộn.

**P1-5. Trạng thái nhân viên đặt ở hai nơi** [UI] `RealtimeView.vue`, `WorkspaceView.vue`
- Hiện trạng: Giám sát có ô tự gõ "Số máy nhánh của bạn" (mặc định 101) để đổi trạng thái, dễ đổi nhầm máy người khác. Bàn làm việc có nút khác, trạng thái hai nơi không dùng chung.
- Sửa: một nút Sẵn sàng / Tạm nghỉ ở thanh đầu, dùng máy nhánh đang kết nối. Bỏ khung này ở Giám sát. Nghe lén và nhắc bài cũng lấy máy của giám sát viên từ softphone.

**P1-6. Menu không theo vai trò** [CODE] `AppLayout.vue`, `router/index.ts`
- Hiện trạng: nhân viên thấy toàn bộ menu quản trị. API thống kê chỉ cho admin và supervisor nhưng lỗi bị nuốt, nên nhân viên thấy trang toàn số 0.
- Sửa: ẩn mục theo `auth.role`, thêm chặn ở router. `agent` đăng nhập vào thẳng Bàn làm việc và vẫn thấy Gọi video, Chiến dịch (khách được giao), Lịch sử. Trang chỉ admin được sửa thì supervisor xem được nhưng nút sửa ẩn đi. Backend vẫn là nơi quyết định quyền; không nới quyền nào.

**P1-7. Cài đặt tổng đài ban đầu khó** [UI]
- Hiện trạng: phải đi đúng thứ tự Trunk, Đầu số, Hàng đợi, Định tuyến ở nhiều trang. Trang Định tuyến chỉ hiện "Chưa có đầu số", "Chưa có trunk" và nút mờ, không có đường đi tiếp.
- Sửa: Tổng quan có danh sách "Hoàn tất cài đặt" (máy nhánh, nhân viên, hàng đợi, trunk, đầu số, định tuyến, gọi thử), tự ẩn khi xong. Chỗ nào thiếu điều kiện thì có link "Tạo trunk" ngay tại đó.
- Lời chào IVR yêu cầu WAV 8000 Hz và đưa lệnh `ffmpeg` cho người dùng: để backend tự chuyển MP3/WAV [BE].

**P1-8. Không sửa được hồ sơ khách** [CODE] [BE] `WorkspaceView.vue`, `customers.go`
- Hiện trạng: chỉ thêm và xóa. Gõ sai tên hoặc đổi hạng thì phải xóa cả hồ sơ, mất luôn ghi chú. Form thêm không có ô email dù API nhận. `/customers`, `/callbacks`, `/stats` chưa có trong `contracts/openapi.yaml`.
- Sửa: thêm `PATCH /customers/{id}` và form sửa dùng chung với form thêm; bổ sung các API này vào `openapi.yaml`.

### P2: Nhất quán và độ tin cậy của số liệu

- **P2-1. Báo cáo không có kỳ** [UI] [BE] `StatsView.vue`, `stats.go`: thêm chọn ngày. API chỉ đọc tối đa 10.000 cuộc nên số liệu sẽ thiếu khi vượt mức này. SLA tính trên **mọi** cuộc gọi, kể cả nội bộ và số thử 600; cần thêm SLA chỉ tính cuộc qua hàng đợi (`queue_id`). Biểu đồ ngày bỏ qua ngày không có cuộc gọi. Bảng xếp hạng có thanh tối thiểu 8% nên 2 cuộc trông như 8 cuộc.
- **P2-2. Tổng quan ít giúp hành động** [UI] `HomeView.vue`: đưa việc cần làm lên đầu (cuộc nhỡ chờ gọi lại, hàng đợi chưa có người trực, cảnh báo AI). Mỗi ô số bấm được và dẫn tới danh sách đã lọc. Biểu đồ hôm nay chỉ tính 200 cuộc đầu. Nút tròn dấu cộng đang mở Bàn làm việc: đổi thành icon bàn phím số "Gọi nhanh".
- **P2-3. Form tạo chiếm chỗ cố định** [UI]: Máy nhánh, Nhân viên, Hàng đợi, Ring Group, Trunk, Đầu số, Danh sách chặn. Chuyển sang nút "Thêm" mở panel bên phải; danh sách rộng hết trang. Bỏ các ô thống kê khi tổng bằng 0.
- **P2-4. Xác nhận xóa** [CODE]: thay 5 chỗ `window.confirm` và các nút phải bấm hai lần (khách hàng, chiến dịch) bằng một `ConfirmDialog` chung, nêu tên đối tượng và hậu quả. Trunk, đầu số, định tuyến hiện xóa ngay khi bấm: bổ sung xác nhận. Rà lại Ring Group, lời chào và danh sách chặn.
- **P2-5. Toast** [CODE] `useToast.ts`: có loại thành công, lỗi, cảnh báo; lỗi ở lại tới khi đóng (hiện mọi toast tự ẩn sau 2,8 giây); lỗi dùng `role="alert"`; có nút hành động "Hoàn tác" hoặc "Thử lại".
- **P2-6. Tìm kiếm** [CODE]: tìm khách không phân biệt dấu ("nguyen" ra "Nguyễn"). Ô tìm trên thanh đầu và ô tìm khách chuẩn hóa số trước khi so khớp: `+84`, `84`, `0`, khoảng trắng.
- **P2-7. Dễ đọc** [CODE]: 64 chỗ dùng chữ 9 đến 11 px, không tính trang chủ; nhiều nhất ở `WorkspaceView` và `AppLayout`. Nội dung cần đọc tối thiểu 12 px, nội dung chính 14 px.
- **P2-8. Ngôn ngữ** [UI]: thống nhất Offline/Ngắt kết nối, Ring Group/Nhóm đổ chuông, Realtime Gateway/Kết nối trực tiếp. Tên menu trùng tiêu đề trang. Ẩn mục "Phân quyền" chưa dùng được.
- **P2-9. Dọn code** [CODE]: `IvrView.vue` không còn nơi nào import; xác nhận rồi xóa, sửa danh sách trang trong `packages/dashboard/CLAUDE.md`.

### P3: Tăng tốc (chỉ làm khi P0 và P1 xong)

- `Ctrl+K`: tìm khách, số, trang và chạy lệnh "Gọi 0912...", "Tạm nghỉ".
- Phím tắt trong cuộc gọi: tắt mic, giữ máy. Không kích hoạt khi đang gõ hoặc `event.isComposing`.
- Sau cuộc gọi: chọn nhanh kết quả, hẹn gọi lại, ghi chú trên một panel; tham khảo `views/campaigns/MyContactsPanel.vue`.

## 5. Quy tắc chung khi sửa

- Bảng: ưu tiên panel bên cạnh thay cho modal hoặc rời trang; tối đa 2 hành động mỗi dòng; có dấu hiệu rõ khi đang lọc [S1].
- Form: bớt số ô phải nhìn trước khi nghĩ tới bớt bước [S2]. Kiểm tra lỗi khi rời ô, xóa lỗi ngay khi đã đúng, vẫn kiểm tra ở server [S3].
- Thông tin phụ xem được mà không rời màn hình chính; tùy chọn nâng cao chỉ hiện khi cần [S4].
- Chờ 1 đến 10 giây: skeleton hoặc spinner đúng vùng; trên 10 giây: có tiến độ [S5].
- Vùng bấm tối thiểu 24x24 px, kéo thả phải có cách thay thế, focus không bị thanh cố định che [S6]. Nút trong cuộc gọi nên từ 44 px.
- LCP ≤ 2,5 s, INP ≤ 200 ms, CLS ≤ 0,1 [S7].

## 6. Hoàn thành một mã việc khi

- [ ] Đạt tiêu chí riêng ở mục 4; ghi số thao tác trước và sau
- [ ] Đủ trạng thái: đang tải, rỗng, lỗi có Thử lại, không có quyền
- [ ] Dùng được bằng bàn phím; đúng ở 360, 768, 1366 px
- [ ] Đụng tới softphone: tạo hai máy nhánh 1XX rồi thử gọi nhau, đổi trang giữa cuộc, mất mạng, từ chối quyền micro, mở hai tab, đăng xuất
- [ ] Trong `packages/dashboard`: `npx vue-tsc --noEmit` và `node --test tests/realtime.test.mjs`
- [ ] Có sửa backend: thêm unit test, chạy `go vet ./...` và `go test ./...`. Máy không cài Go thì chạy trong image `golang` ghi ở `backend/Dockerfile`, mount **cả repo** vì test đọc `testdata/` và `infra/`
- [ ] `docker compose --profile video up -d --build web` (thêm `backend` nếu có sửa) rồi xem lại ở `http://localhost:5173`; console không có lỗi mới
- [ ] Đụng tới phòng video: `node scripts/verify-video.mjs`
- [ ] `mingw32-make docs-lint` đạt; không còn file tạm

Báo cáo: mã việc, thao tác trước và sau, file đã sửa, đã kiểm tra gì, chưa kiểm tra gì, điều cần quyết.

## 7. Tiến độ và thứ tự làm

- [x] P0-2 danh bạ khách dùng chung
- [x] P1-4 lịch sử theo khách

1. [ ] P0-1 ghi chú nhầm khách
2. [ ] P0-4 lỗi bị giấu
3. [ ] P0-5 quyền đổi trạng thái [BE]
4. [ ] P1-1 gọi một lần bấm
5. [ ] P1-3 lịch sử cuộc gọi
6. [ ] P1-2 thanh cuộc gọi nổi
7. [ ] P0-3 hàng chờ gọi lại [BE]
8. [ ] P1-5 một nút trạng thái
9. [ ] P1-6 menu theo vai trò
10. [ ] P1-8 sửa hồ sơ khách [BE]
11. [ ] P1-7 hướng dẫn cài đặt ban đầu
12. [ ] P2, sau đó P3

Các việc [BE] cần duyệt thiết kế: trình sớm, song song với các việc đầu.

## 8. Nguồn

- [S1] https://www.nngroup.com/articles/data-tables
- [S2] https://baymard.com/blog/checkout-flow-ux-research (nghiên cứu về thanh toán, áp dụng tương tự)
- [S3] https://baymard.com/research-articles/inline-form-validation
- [S4] https://www.nngroup.com/articles/complex-application-design/
- [S5] https://www.uxtigers.com/post/progress-indicators
- [S6] https://www.w3.org/WAI/standards-guidelines/wcag/new-in-22/
- [S7] https://web.dev/articles/defining-core-web-vitals-thresholds
