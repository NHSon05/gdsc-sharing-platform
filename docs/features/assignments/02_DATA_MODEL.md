# Assignment — Mô hình dữ liệu

Migration: `AddAssignments`, schema `gdsc`. Mọi mốc thời gian dùng `timestamptz` và `DateTimeOffset.UtcNow`.

## 1. Sơ đồ

```mermaid
erDiagram
    DEPARTMENT ||--o{ ASSIGNMENT : owns
    ROADMAP_NODE |o--o{ ASSIGNMENT : "optional"
    ASSIGNMENT ||--o{ ASSIGNMENT_ASSIGNEE : has
    ASSIGNMENT ||--o{ ASSIGNMENT_SUBMISSION : receives
    USER ||--o{ ASSIGNMENT_ASSIGNEE : "is assigned"
    USER ||--o{ ASSIGNMENT_SUBMISSION : submits
    SHARING_CONTENT |o--o{ ASSIGNMENT_SUBMISSION : "optional"
```

## 2. `Assignment`

| Cột | Kiểu | Bắt buộc | Ghi chú |
|---|---|:-:|---|
| `Id` | `Guid` | ✓ | PK |
| `DepartmentId` | `Guid` | ✓ | FK → `Departments`, `Restrict` |
| `RoadmapNodeId` | `Guid?` | | FK → `RoadmapNodes`, `SetNull` |
| `Title` | `varchar(200)` | ✓ | |
| `Instructions` | `text` | | Markdown, sanitize khi render |
| `DueAtUtc` | `timestamptz` | ✓ | |
| `Status` | `int` | ✓ | `Draft = 0`, `Published = 1`, `Closed = 2` |
| `CreatedByUserId` | `Guid` | ✓ | FK → `Users`, `Restrict` |
| `PublishedAt`, `ClosedAt` | `timestamptz?` | | |
| `Version` | `uint` (xmin) | ✓ | Optimistic concurrency, ETag |
| `CreatedAt`, `UpdatedAt`, `IsDeleted`, `DeletedAt` | | | Audit, soft delete |

Index: (`DepartmentId`, `Status`) WHERE NOT `IsDeleted`; (`RoadmapNodeId`) WHERE NOT NULL.

### Chuyển trạng thái

```text
Draft ──publish──▶ Published ──close──▶ Closed
  └──delete (soft)
```

## 3. `AssignmentAssignee`

| Cột | Kiểu | Bắt buộc | Ghi chú |
|---|---|:-:|---|
| `AssignmentId` | `Guid` | ✓ | FK, `Cascade` |
| `UserId` | `Guid` | ✓ | FK → `Users`, `Restrict` |
| `AssignedAt` | `timestamptz` | ✓ | |
| `AssignedByUserId` | `Guid` | ✓ | |

PK (`AssignmentId`, `UserId`). Index (`UserId`) cho trang "Bài của tôi".

## 4. `AssignmentSubmission`

| Cột | Kiểu | Bắt buộc | Ghi chú |
|---|---|:-:|---|
| `Id` | `Guid` | ✓ | PK |
| `AssignmentId` | `Guid` | ✓ | FK, `Restrict` |
| `UserId` | `Guid` | ✓ | FK → `Users`, `Restrict` |
| `SharingContentId` | `Guid?` | | FK → `SharingContents`, `SetNull` |
| `Url` | `varchar(2048)?` | | Chỉ `http`/`https` |
| `Note` | `varchar(2000)?` | | |
| `SubmittedAt` | `timestamptz` | ✓ | Lần nộp gần nhất |
| `IsLate` | `bool` | ✓ | |
| `Status` | `int` | ✓ | `Submitted = 0`, `ChangesRequested = 1`, `Approved = 2` |
| `ReviewNote` | `varchar(2000)?` | | |
| `ReviewedByUserId` | `Guid?` | | |
| `ReviewedAt` | `timestamptz?` | | |
| `Version` | `uint` (xmin) | ✓ | |

- Unique (`AssignmentId`, `UserId`): chặn nộp trùng khi gửi đồng thời.
- Check constraint: `SharingContentId IS NOT NULL OR Url IS NOT NULL`.
- Index (`AssignmentId`, `Status`) cho bảng review.

### Chuyển trạng thái

```text
Submitted ──request changes──▶ ChangesRequested ──resubmit──▶ Submitted
    └────────approve──────────▶ Approved (khoá)
```

## 5. `NotificationType` (bổ sung)

```csharp
AssignmentAssigned = 6,
SubmissionReviewed = 7
```

## 6. (Tuỳ chọn, mục 1b) `DepartmentAssigner`

| Cột | Kiểu | Ghi chú |
|---|---|---|
| `DepartmentId` | `Guid` | PK phần 1 |
| `UserId` | `Guid` | PK phần 2 |
| `GrantedByUserId` | `Guid` | Lead / Vice Lead cấp quyền |
| `GrantedAt` | `timestamptz` | |
