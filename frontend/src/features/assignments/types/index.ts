export type AssignmentState = "todo" | "submitted" | "approved";
export type AssignmentStatus = "Draft" | "Published" | "Closed";
export type SubmissionStatus =
  "NotSubmitted" | "Submitted" | "ChangesRequested" | "Approved";
export type Decision = "Approve" | "RequestChanges";
export interface Department {
  id: string;
  name: string;
  slug: string;
}
export interface Person {
  id: string;
  displayName: string;
  avatarUrl: string | null;
}
export interface Submission {
  user: Person;
  status: SubmissionStatus;
  sharingContent: { id: string; title: string; slug: string } | null;
  url: string | null;
  note: string | null;
  submittedAtUtc: string | null;
  isLate: boolean;
  reviewNote: string | null;
  reviewedAtUtc: string | null;
  version: number | null;
}
export interface Assignment {
  id: string;
  department: Department;
  roadmapNode: { id: string; title: string; roadmapSlug: string } | null;
  title: string;
  instructions: string | null;
  dueAtUtc: string;
  status: AssignmentStatus;
  createdBy: Person;
  assigneeCount: number;
  submittedCount: number;
  pendingReviewCount: number;
  canManage: boolean;
  isAssignee: boolean;
  mySubmission: Submission | null;
  version: number;
}
export interface AssignmentPage {
  items: Assignment[];
  totalCount: number;
  page: number;
  pageSize: number;
  stats: { open: number; pendingReview: number; participants: number } | null;
}
export interface AssignmentInput {
  title: string;
  departmentId: string;
  roadmapNodeId: string | null;
  dueAtUtc: string;
  instructions: string | null;
  assigneeIds: string[];
}
export interface SubmissionInput {
  sharingContentId: string | null;
  url: string | null;
  note: string | null;
}
export type ListFilter = { page: number; state: AssignmentState | "managed" };
