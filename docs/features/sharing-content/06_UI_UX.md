# Sprint 4 — UI/UX

## 1. Trang Sharing Content

Hiển thị:

- Danh sách dạng card hoặc list.
- Tiêu đề, tóm tắt, ảnh bìa, tác giả, tag và ngày công khai.
- Tìm kiếm theo tiêu đề và nội dung tóm tắt.
- Lọc theo tag và tác giả.
- Phân trang hoặc tải thêm có kiểm soát.

## 2. Trang chi tiết Content

Hiển thị:

- Tiêu đề và tóm tắt.
- Owner và Contributor.
- Nội dung Markdown đã render an toàn.
- Nút Like, Comment, Saved và Report nằm trong khối bài viết, dưới nội dung. Khu vực comment nằm ngay dưới các nút, trong cùng khối.
- Danh sách tài liệu link và file.
- Các lịch sharing liên quan.
- Roadmap node liên quan nếu tích hợp Sprint 3.

## 3. Khu vực “Nội dung của tôi”

Các tab:

```text
Draft
Pending Review
Published
Rejected
Archived
```

Chức năng:

- Tạo bài mới.
- Lưu bản nháp.
- Thêm Contributor và Tag.
- Upload hoặc sắp xếp tài liệu.
- Gửi duyệt.
- Xem ReviewNote.
- Rút yêu cầu duyệt khi còn hợp lệ.

## 4. Trang duyệt nội dung của Admin

- Danh sách PendingReview ưu tiên theo thời gian gửi.
- Xem trước Markdown và tài liệu.
- Hiển thị lịch sử xử lý.
- Approve hoặc Reject.
- Reject mở hộp thoại bắt buộc nhập lý do.

## 5. Trang Sharing Schedule

Có hai chế độ:

- `List View`: Dễ đọc trên mobile, nhóm theo ngày hoặc tháng.
- `Calendar View`: Tháng hoặc tuần, bấm lịch để mở chi tiết.

Mỗi lịch hiển thị:

- Tiêu đề.
- Ngày, giờ bắt đầu và giờ kết thúc, không kèm tên múi giờ.
- Hình thức Online, Offline hoặc Hybrid.
- Địa điểm hoặc biểu tượng họp trực tuyến.
- Người trình bày.
- Trạng thái.

## 6. Chi tiết lịch

- Ngày và giờ bắt đầu trên một dòng, ví dụ "Friday, December 4, 2026 · 01:23 AM", theo múi giờ của lịch. Không hiển thị giờ kết thúc, ngày kết thúc hay tên múi giờ.
- Địa điểm hoặc link họp.
- Danh sách Presenter cùng vai trò.
- Nội dung liên quan.
- Đối tượng được mời ở mức mô tả, không công khai danh sách thành viên.
- Lý do hủy nếu lịch Cancelled.

## 7. Admin quản lý lịch

- Form tạo/sửa lịch cho Admin và Content Owner trong phạm vi được phép.
- Bộ chọn ngày, giờ và múi giờ.
- Chọn Delivery Mode và hiển thị field theo điều kiện.
- Tìm và chọn nhiều Presenter (Admin); Member tự tạo lịch sẽ mặc định là Presenter của lịch đó.
- Chọn Content đã có.
- Chọn AllMembers hoặc Gen/Department.
- Cảnh báo trùng lịch trước khi lưu.
- Hộp thoại xác nhận khi publish, complete hoặc cancel.

## 8. Trạng thái giao diện

- Loading skeleton cho danh sách và chi tiết.
- Empty state riêng cho content, lịch và kết quả tìm kiếm.
- Lỗi validation hiển thị cạnh field.
- Lỗi concurrency yêu cầu tải lại bản mới trước khi tiếp tục.
- Không tự retry mutation.

## 9. Khả năng truy cập

- Form có label rõ ràng.
- Calendar có chế độ list thay thế cho bàn phím và screen reader.
- Modal quản lý focus đúng.
- Màu trạng thái luôn đi kèm chữ hoặc icon.
- Link họp không hiển thị cho người không thuộc audience.

## 10. Tạo Sharing, Blog và Event

- Sharing tạo một lịch có giờ bắt đầu, thời lượng dự kiến (30 phút đến 5 giờ, mỗi bước 30 phút, mặc định 1 giờ) và giờ kết thúc chỉ đọc bằng giờ bắt đầu cộng thời lượng, cùng hình thức và địa điểm hoặc link họp. Summary mô tả nội dung. Link tài liệu HTTP(S) là bắt buộc. Ảnh bìa là tùy chọn.
- Event dùng chung form lịch với Sharing nhưng tự nhập giờ kết thúc, có thể thêm ảnh bìa và link đăng ký. Các bản ghi Sharing và Event hiển thị trong lịch, với dữ liệu thời gian và đối tượng được cập nhật tại lịch.
- Các ban, thế hệ và vai trò CLB là các điều kiện độc lập. Người thuộc ít nhất một nhóm được chọn có quyền xem lịch đã công bố. Nontech chọn các ban Marketing, Media và Community đang hoạt động, cùng ban Nontech nếu có.
- Thành viên tạo lịch nháp. Admin có thể công bố lịch ngay hoặc lưu nháp. Bộ lọc đối tượng được dùng cho danh sách, chi tiết, link họp và RSVP.
- Blog có nội dung Markdown, ảnh bìa và ảnh chèn giữa bài. Người dùng chọn ảnh hoặc dán ảnh từ clipboard. Preview dùng ảnh tạm trong trình duyệt. Khi lưu, trình duyệt thu nhỏ ảnh về tối đa 1.600 px theo cạnh dài và nén trước khi gửi.
- API ảnh nhận JPEG, PNG và WebP với tối đa 1 MiB mỗi ảnh. Blog dùng tối đa tám ảnh tải lên, kể cả ảnh bìa. Ảnh dùng đường dẫn tĩnh khó đoán dưới `/uploads/sharing` và lưu trong volume upload hiện có. File tài liệu trong form Sharing mới dùng link. API tài liệu riêng vẫn phục vụ tài liệu từ trước.
- Slug Blog tự đề xuất từ tiêu đề trong mục nâng cao và giữ nguyên sau lần công bố đầu tiên.
