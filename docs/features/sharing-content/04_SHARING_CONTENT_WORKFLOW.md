# Sprint 4 — Quy trình Sharing Content

## 1. Luồng chính

```text
Member tạo bài
→ Draft
→ Thêm Contributor, Tag và tài liệu
→ Owner bấm Đăng bài
→ Published (không qua bước duyệt)
→ Admin Archive khi không còn sử dụng
```

Bước duyệt bài đã bị bỏ. Migration `AddContentReportsAndDirectPublish` chuyển các bài `PendingReview` và `Rejected` cũ về `Draft`. Hai trạng thái này chỉ còn trong enum để đọc dữ liệu cũ.

## 2. Báo cáo vi phạm

```text
Thành viên báo cáo bài Published (lý do + chi tiết)
→ ContentReport ở trạng thái Open, Admin nhận thông báo
→ Admin xem ở tab "Báo cáo vi phạm" của Admin Portal
→ Resolved (đã xử lý, ví dụ đã Archive bài) hoặc Dismissed (bỏ qua)
```

## 3. Quyền chỉnh sửa

| Trạng thái    |    Owner    | Contributor  |           Admin           |
| ------------- | :---------: | :----------: | :-----------------------: |
| Draft         | Sửa toàn bộ, Đăng bài | Không xem/sửa |           Có             |
| Published     | Sửa toàn bộ |    Không     | Đưa về Draft hoặc Archive |
| Archived      |    Không    |    Không     | Có thể khôi phục về Draft |

Contributor không được:

- Xóa Owner.
- Thêm hoặc xóa tác giả khác.
- Đăng bài.
- Thay đổi trạng thái.

## 4. Quy tắc đăng bài

- Chỉ Owner đăng bài.
- Không đăng bài thiếu Owner hoặc BodyMarkdown.
- Đăng lại sau khi trả về Draft giữ nguyên `PublishedAtUtc` lần đầu.
- Mỗi lần publish, return-to-draft, archive, report và xử lý báo cáo đều có audit log.

## 6. Liên kết Roadmap

Đề xuất mở rộng trong Sprint 4: một Sharing Content có thể liên kết với nhiều `RoadmapNode` của Sprint 3 để người học tìm thấy bài chia sẻ ngay trong lộ trình.

Nếu triển khai, sử dụng bảng nối `SharingContentRoadmapNode` và không tạo dependency ngược từ module Roadmap sang Sharing.
