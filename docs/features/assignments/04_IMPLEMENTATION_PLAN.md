# Assignment — Kế hoạch triển khai

Tổng ước lượng: **4,5–6 ngày** (thêm khoảng 0,5 ngày nếu làm mục 1b).

## Bước 1 — Domain và database (≈ 1 ngày)

- `Domain/Assignments/`: `Assignment`, `AssignmentAssignee`, `AssignmentSubmission`, các enum trạng thái. Chuyển trạng thái đặt trong entity.
- `Infrastructure/Persistence/Configurations/Assignments/`: cấu hình FK, unique, check constraint, index theo `02_DATA_MODEL.md`.
- Thêm `NotificationType.AssignmentAssigned`, `SubmissionReviewed`.
- Migration `AddAssignments`.
- Unit test: chuyển trạng thái assignment và bài nộp, nộp trễ, nộp lại, khoá sau `Approved`.

**Điểm dừng:** review migration trước khi sang bước 2.

### 1b. (Tuỳ chọn) Uỷ quyền giao bài

Chỉ làm nếu được xác nhận. Thêm bảng `DepartmentAssigner`; Lead / Vice Lead cấp hoặc thu quyền giao bài trong phòng ban mình; `CanManageAsync` kiểm tra thêm bảng này.

## Bước 2 — API (≈ 1–1,5 ngày)

- `Application/Features/Assignments/`: DTO, validator (FluentValidation), `IAssignmentService`.
- `Infrastructure/Services/Assignments/AssignmentService.cs`:
  - `CanManageAsync(userId, departmentId)` và `ManagedDepartmentIdsAsync(userId)`, đọc `RoleAssignments` giống `MemberDirectoryService`.
  - Read dùng projection + `AsNoTracking`.
  - Thao tác ghi kiểm tra quyền trên phòng ban của assignment, phạm vi người nhận, ownership của bài Sharing.
  - Thông báo qua `SocialOperations.NotifyAsync`.
- `Api/Controllers/AssignmentsController.cs` theo `03_API_CONTRACT.md`, có rate limit và ETag.
- Integration test (xem phần Kiểm thử).

## Bước 3 — Frontend (≈ 1,5–2 ngày)

Tạo `features/assignments/` gồm `api`, `hooks`, `queries/keys`, `types`, `components`.

- Đổi route `/assignments-preview` → **`/assignments`**, cập nhật `sidebar.config.ts`, xoá trang mock.
- **Tab "Bài của tôi"** (mọi người):
  - Lọc *Cần làm / Đã nộp / Đã duyệt*; badge hạn nộp (sắp hết hạn, trễ).
  - Trang chi tiết `/assignments/[id]`: đề bài (`MarkdownViewer`), link node roadmap nếu có, form nộp bài (`Dropdown` chọn bài Sharing đã đăng, hoặc `TextField` URL; `Textarea` ghi chú), hiện ghi chú review.
- **Tab "Quản lý"** (chỉ hiện khi `managed/departments` không rỗng):
  - Số liệu như mock (bài đang mở, chờ duyệt, người tham gia) lấy từ API.
  - Dialog tạo/sửa: chọn Phòng ban trước (tự chọn nếu chỉ có 1), Roadmap/Node tuỳ chọn, hạn nộp, `MultiSelect` người nhận chỉ gồm thành viên phòng ban đã chọn, nút "Thêm cả phòng ban".
  - Bảng bài nộp: người, trạng thái, thời gian nộp, trễ, link; nút Duyệt / Yêu cầu sửa (`Dialog` có ghi chú).
- Dùng component chung đã có: `Pagination`, `Dropdown`, `MultiSelect`, `TextField`, `Textarea`, `SegmentedControl`, `EmptyState`, `LoadingState`.
- i18n `assignments.*` cho cả `en` và `vi`.

## Bước 4 — Tích hợp và tài liệu (≈ 0,5–1 ngày)

- Drawer node roadmap hiện các assignment gắn node đó.
- Bấm thông báo `AssignmentAssigned` / `SubmissionReviewed` mở thẳng trang chi tiết.
- Cập nhật `docs/ARCHITECTURE.MD` (Sprint 2 — Assignments) và các file trong thư mục này nếu hợp đồng thay đổi.

## Kiểm thử

### Unit

- Chuyển trạng thái `Assignment` và `AssignmentSubmission`, bao gồm các chuyển trạng thái không hợp lệ.
- `IsLate` đúng quanh mốc `DueAtUtc`.
- Validator: URL chỉ `http`/`https`, bắt buộc có bài Sharing hoặc URL, độ dài trường.

### Integration

- Member thường gọi endpoint quản lý → `403`; `managed/departments` trả rỗng.
- Lead phòng A tạo / sửa / review bài của phòng B → `403`.
- Vice Lead làm được mọi thao tác như Lead.
- Người giữ vai trò ở 2 phòng ban quản lý được cả 2; `managed/departments` trả đúng 2.
- Lead giao bài cho người ngoài phòng ban → `400`; Admin thì được.
- Lead bị gỡ vai trò → mất quyền ở request kế tiếp.
- Người không được giao nộp bài → `403`; xem chi tiết → `404`.
- Nộp bài Sharing của người khác hoặc chưa đăng → `400`.
- Hai request nộp đồng thời → chỉ 1 bài nộp (unique constraint).
- Review bài đã `Approved` → `409`; sai `If-Match` → `412`.
- Assignment không gắn node vẫn tạo và nộp được; bài có gắn node xuất hiện ở endpoint của node.
- Kiểm tra snapshot migration.

### Frontend

- Hàm tính badge hạn nộp (sắp hết hạn, trễ) và nhãn trạng thái hiển thị.
- `tsc`, `lint`, `npm test`, `npm run build`.

## Definition of Done

Theo `AGENTS.md` mục 18: quy tắc nghiệp vụ, validation, phân quyền phía server, build và test qua, migration đã review, OpenAPI phản ánh endpoint, lỗi dạng ProblemDetails, tài liệu cập nhật.
