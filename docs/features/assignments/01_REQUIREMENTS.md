# Assignment — Yêu cầu nghiệp vụ

## 1. Mục tiêu

Thay trang mock `/assignments-preview` bằng tính năng giao bài tập thật: người quản lý phòng ban giao bài cho thành viên, thành viên nộp bài, người quản lý review.

## 2. Quyết định đã chốt

| Câu hỏi | Quyết định |
|---|---|
| Ai được tạo và giao bài? | **Admin**: mọi phòng ban. **Lead / Vice Lead**: chỉ phòng ban mình đang giữ vai trò |
| Assignment thuộc về đâu? | Bắt buộc gắn **1 phòng ban** (`DepartmentId`); đây là căn cứ phân quyền |
| Gắn node roadmap? | **Không bắt buộc** (`RoadmapNodeId` có thể trống) |
| Người giữ vai trò ở 2 phòng ban | Khi tạo bài thì chọn phòng ban, trong các phòng ban mình là Lead hoặc Vice Lead |
| Giao cho ai? | Lead / Vice Lead: chỉ **thành viên đang hoạt động của phòng ban đó**. Admin: bất kỳ thành viên đang hoạt động nào |
| Nộp bài bằng gì? | Bài Sharing **đã đăng của chính mình**, hoặc URL `http`/`https`, kèm ghi chú |
| Nộp trễ? | Vẫn cho nộp, đánh dấu **Late** |
| Mỗi người nộp mấy lần? | Mỗi người 1 bài nộp cho mỗi assignment; nộp lại thì ghi đè |

> **Cần xác nhận:** có cho Lead / Vice Lead uỷ quyền giao bài cho người khác (ví dụ mentor) không? Nếu có, xem mục 1b trong `04_IMPLEMENTATION_PLAN.md`.

## 3. Vai trò

### Member (người được giao)

- Xem danh sách bài được giao, chia theo *Cần làm / Đã nộp / Đã duyệt*.
- Xem đề bài, hạn nộp và node roadmap liên quan (nếu có).
- Nộp hoặc nộp lại khi bài nộp đang ở `Submitted` hoặc `ChangesRequested`.
- Xem ghi chú review.

Member không được xem assignment mà mình không được giao.

### Người quản lý phòng ban (Admin, Lead, Vice Lead)

Có toàn bộ quyền của Member, và trong phạm vi phòng ban mình quản lý có thể:

- Tạo, sửa, publish, close assignment.
- Xoá assignment ở trạng thái `Draft`.
- Thay danh sách người được giao.
- Xem tất cả bài nộp, kể cả người chưa nộp.
- Duyệt (`Approved`) hoặc yêu cầu sửa (`ChangesRequested`), kèm ghi chú.

Vice Lead có quyền **như Lead**.

## 4. Quy tắc nghiệp vụ

1. Người dùng **quản lý** phòng ban D khi là Admin, hoặc có `RoleAssignment` đang hoạt động với mã `LEAD` hoặc `SUBLEAD`, trên `DepartmentMembership` đang hoạt động của D, thuộc một `ClubMembership` đang hoạt động.
2. Mọi thao tác quản lý được kiểm tra trên **phòng ban của assignment**. Khi sửa, không được đổi `DepartmentId` sang phòng ban mình không quản lý.
3. Bị gỡ vai trò thì mất quyền ở request kế tiếp. Assignment vẫn còn; Lead mới tiếp quản.
4. Chỉ assignment `Published` mới nhận bài nộp. Assignment `Closed` thì khoá nộp bài.
5. Chỉ người được giao mới nộp được.
6. Bài nộp phải có `SharingContentId` (bài `Published` của chính người nộp) **hoặc** URL `http`/`https`.
7. Nộp sau `DueAtUtc` thì `IsLate = true`.
8. Bài nộp `Approved` thì khoá: không nộp lại và không review lại.
9. Assignment đã có bài nộp thì không được xoá, chỉ được `Close`.
10. Không gỡ người được giao đã nộp bài.

## 5. Thông báo

- `AssignmentAssigned`: gửi cho người được giao khi assignment được publish, hoặc khi người đó được thêm vào bài đã publish.
- `SubmissionReviewed`: gửi cho người nộp khi bài được duyệt hoặc bị yêu cầu sửa.

## 6. Ngoài phạm vi bản đầu

- Nhắc hạn nộp tự động (cần background job).
- AI review queue.
- Lead toàn Gen giao bài cho nhiều phòng ban.
- Chấm điểm.
