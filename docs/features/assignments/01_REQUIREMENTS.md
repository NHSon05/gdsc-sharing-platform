# Assignment — Requirements

## 1. Goal

Replace the mock page `/assignments-preview` with a real assignment feature: department managers assign work to members, members submit it, and managers review it.

## 2. Decisions

| Question | Decision |
|---|---|
| Who can create and assign work? | **Admin** in any department. **Lead / Vice Lead** and **delegated assigners** in their authorized departments |
| What does an assignment belong to? | Exactly **one department** (`DepartmentId`, required); authorization is based on it |
| Linked to a roadmap node? | **Optional** (`RoadmapNodeId` may be null) |
| A person holding roles in two departments | Picks the department when creating, from the departments where they are Lead or Vice Lead |
| Who can receive it? | Lead / Vice Lead and delegated assigners can assign only **active members of that department**. Admin can assign any active member |
| What is submitted? | One of the submitter's **own published** Sharing posts, or an `http`/`https` URL, plus an optional note |
| Late submissions? | Accepted and flagged **Late** |
| Submissions per member? | One per member per assignment; resubmitting replaces it |

An Admin (any department) or a Lead / Vice Lead (their own department) can grant or revoke assigning rights. A delegation does not confer the right to delegate further.

## 3. Roles

### Member (assignee)

- Lists the assignments they received, grouped as *To do / Submitted / Approved*.
- Reads the instructions, the due date and the linked roadmap node, if any.
- Submits, or resubmits while the submission is `Submitted` or `ChangesRequested`.
- Reads the review note.

A member cannot see assignments they were not given.

### Department manager (Admin, Lead, Vice Lead, delegated assigner)

Has every Member permission and, within the departments they manage, can:

- Create, edit, publish and close assignments.
- Delete an assignment while it is `Draft`.
- Replace the assignee list.
- See every submission, including assignees who have not submitted.
- Approve (`Approved`) or request changes (`ChangesRequested`) with a note.

A Vice Lead has **the same permissions as a Lead**.

## 4. Business rules

1. A user **manages** department D if they are an Admin, have a `DepartmentAssigner` grant for D, or hold an active `RoleAssignment` with code `LEAD` or `SUBLEAD` on an active `DepartmentMembership` of D that belongs to an active `ClubMembership`.
2. Every management action is checked against **the assignment's department**. An edit cannot move the assignment to a department the user does not manage.
3. Revoking a role or grant takes effect on the next request. The user loses management access when they have no other qualifying role or grant. Assignments stay with the department.
4. Only a `Published` assignment accepts submissions. A `Closed` assignment is locked.
5. Only assignees can submit.
6. A submission needs a `SharingContentId` (a `Published` post of the submitter) **or** an `http`/`https` URL.
7. Submitting after `DueAtUtc` sets `IsLate = true`.
8. An `Approved` submission is locked: no resubmission and no further review. Only a `Submitted` entry can be reviewed; requesting changes requires a note.
9. Only a `Draft` assignment can be deleted (hard delete). A published assignment can only be `Closed`.
10. Publishing needs at least one assignee. A `Closed` assignment cannot be edited and its assignees cannot change.
11. An assignee who has submitted cannot be removed.

## 5. Notifications

- `AssignmentAssigned`: sent to assignees when the assignment is published, or when they are added to an already published assignment.
- `SubmissionReviewed`: sent to the submitter when their work is approved or changes are requested.

## 6. Out of scope for the first release

- Automatic due-date reminders (needs a background job).
- AI review queue.
- Generation-wide Leads assigning across departments.
- Grading.
