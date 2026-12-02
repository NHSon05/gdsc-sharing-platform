import type { ContentSummary } from "@/features/sharing";

export interface CursorPage<T> {
  items: T[];
  nextCursor: string | null;
}
export interface InteractionResponse {
  contentId: string;
  isLikedByCurrentUser: boolean;
  likeCount: number;
}
export interface SavedResponse {
  contentId: string;
  isSavedByCurrentUser: boolean;
}
export interface SavedItem {
  content: ContentSummary;
  savedAtUtc: string;
}
export type CommentStatus = "Active" | "Deleted" | "Hidden";
export interface CommentResponse {
  id: string;
  sharingContentId: string;
  authorUserId: string;
  parentCommentId: string | null;
  bodyMarkdown: string | null;
  status: CommentStatus;
  moderationReason: string | null;
  moderatedByUserId: string | null;
  createdAtUtc: string;
  updatedAtUtc: string | null;
  deletedAtUtc: string | null;
  version: number;
  authorName?: string | null;
  authorAvatarUrl?: string | null;
}
export type RsvpStatus = "Going" | "Maybe" | "NotGoing";
export interface RsvpResponse {
  scheduleId: string;
  status: RsvpStatus;
  updatedAtUtc: string;
  version: number;
}
export interface RsvpSummary {
  scheduleId: string;
  going: number;
  maybe: number;
  notGoing: number;
  noResponse: number;
}
export interface RsvpMember {
  userId: string;
  status: RsvpStatus;
  respondedAtUtc: string;
  updatedAtUtc: string | null;
  version: number;
}
export type NotificationType =
  | "ContentLiked"
  | "ContentCommented"
  | "CommentReplied"
  | "ScheduleUpdated"
  | "ScheduleCancelled"
  | "ContentReported";
export interface NotificationResponse {
  id: string;
  type: NotificationType;
  actorUserId: string | null;
  entityType: string;
  entityId: string;
  title: string;
  message: string;
  route: string | null;
  isRead: boolean;
  createdAtUtc: string;
}
export interface UnreadCount {
  count: number;
}

export const contentReportReasons = [
  "Spam",
  "Inappropriate",
  "Misinformation",
  "Copyright",
  "Other",
] as const;
export type ContentReportReason = (typeof contentReportReasons)[number];
export type ContentReportStatus = "Open" | "Resolved" | "Dismissed";
export interface ContentReportResponse {
  id: string;
  contentId: string;
  contentTitle: string;
  contentSlug: string;
  contentStatus: string;
  reporterUserId: string;
  reporterName: string;
  reason: ContentReportReason;
  details: string | null;
  status: ContentReportStatus;
  createdAtUtc: string;
  handledAtUtc: string | null;
  handledByUserId: string | null;
}
