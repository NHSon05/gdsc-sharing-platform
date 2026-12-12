# Assignment — API contract

- Tiền tố: `/api/v1/assignments`. Mọi endpoint yêu cầu tài khoản đang hoạt động (`RequireActiveUser`).
- Quyền quản lý **không** dùng `AdminPolicy`; service kiểm tra bằng `CanManageAsync(userId, departmentId)`.
- Lỗi trả về ProblemDetails. Sửa đổi dùng `ETag` / `If-Match`; sai version trả `412`.
- Rate limit: nộp bài dùng `sharing-submit`; thao tác quản lý dùng `social-edit`.

## 1. Endpoint

| Method | Route | Quyền | Kết quả |
|---|---|---|---|
| `GET` | `/managed?status&departmentId&page&pageSize` | Người quản lý | `200` trang assignment thuộc phòng ban mình quản lý (Admin: tất cả) |
| `GET` | `/managed/departments` | Mọi người | `200` danh sách phòng ban mình được giao bài (rỗng với Member thường) |
| `POST` | `/` | Quản lý `departmentId` | `201` + `Location` |
| `PATCH` | `/{id}` | Quản lý phòng ban của bài | `200` |
| `DELETE` | `/{id}` | Như trên, chỉ khi `Draft` | `204` |
| `POST` | `/{id}/publish` | Như trên | `200` |
| `POST` | `/{id}/close` | Như trên | `200` |
| `PUT` | `/{id}/assignees` | Như trên | `200` |
| `GET` | `/{id}/submissions` | Như trên | `200` mỗi người được giao 1 dòng, kể cả chưa nộp |
| `POST` | `/{id}/submissions/{userId}/review` | Như trên | `200` |
| `GET` | `/mine?state=todo\|submitted\|approved&page&pageSize` | Mọi người | `200` bài mình được giao, kèm trạng thái nộp |
| `GET` | `/{id}` | Người được giao hoặc người quản lý | `200`; không có quyền trả `404` |
| `PUT` | `/{id}/submission` | Người được giao | `200` |
| `GET` | `/api/v1/roadmaps/nodes/{nodeId}/assignments` | Mọi người | `200` bài đã publish gắn node mà mình được giao hoặc quản lý |

## 2. Request

```jsonc
// POST /api/v1/assignments
{
  "departmentId": "guid",
  "roadmapNodeId": "guid | null",
  "title": "Build a REST API",
  "instructions": "markdown | null",
  "dueAtUtc": "2026-12-31T16:59:00Z",
  "assigneeIds": ["guid"]
}

// PATCH /api/v1/assignments/{id}  (các trường tuỳ chọn)
{ "title": "...", "instructions": "...", "dueAtUtc": "...", "roadmapNodeId": null, "departmentId": "guid" }

// PUT /api/v1/assignments/{id}/assignees
{ "userIds": ["guid"] }

// PUT /api/v1/assignments/{id}/submission
{ "sharingContentId": "guid | null", "url": "https://... | null", "note": "..." }

// POST /api/v1/assignments/{id}/submissions/{userId}/review
{ "decision": "Approve | RequestChanges", "note": "..." }
```

## 3. Response

```jsonc
// AssignmentResponse
{
  "id": "guid",
  "department": { "id": "guid", "name": "Backend", "slug": "backend" },
  "roadmapNode": { "id": "guid", "title": "REST API", "roadmapSlug": "backend" } /* | null */,
  "title": "...",
  "instructions": "...",
  "dueAtUtc": "...",
  "status": "Draft | Published | Closed",
  "createdBy": { "id": "guid", "displayName": "...", "avatarUrl": null },
  "assigneeCount": 12,
  "submittedCount": 8,
  "pendingReviewCount": 3,
  "canManage": true,
  "mySubmission": null /* SubmissionResponse | null */
}

// SubmissionResponse
{
  "user": { "id": "guid", "displayName": "...", "avatarUrl": null },
  "status": "NotSubmitted | Submitted | ChangesRequested | Approved",
  "sharingContent": { "id": "guid", "title": "...", "slug": "..." } /* | null */,
  "url": "https://...",
  "note": "...",
  "submittedAt": "...",
  "isLate": false,
  "reviewNote": "...",
  "reviewedAt": "..."
}
```

## 4. Mã lỗi

| Tình huống | Mã |
|---|---|
| Dữ liệu sai (title rỗng, URL không phải http/https, thiếu cả bài Sharing lẫn URL) | `400` |
| Giao cho người ngoài phòng ban (khi không phải Admin) | `400` |
| Bài Sharing không phải của mình hoặc chưa đăng | `400` |
| Không quản lý phòng ban của bài | `403` |
| Member gọi endpoint quản lý | `403` |
| Không được giao và không quản lý, khi xem chi tiết | `404` |
| Nộp bài khi assignment không ở `Published` | `409` |
| Nộp lại hoặc review bài đã `Approved` | `409` |
| Xoá assignment không ở `Draft`, hoặc gỡ người đã nộp | `409` |
| `If-Match` lệch version | `412` |
