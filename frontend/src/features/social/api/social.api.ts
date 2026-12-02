import { httpClient } from "@/core/http/http-client";
import type { SharingPage } from "@/features/sharing";
import type {
  CommentResponse,
  ContentReportReason,
  ContentReportResponse,
  ContentReportStatus,
  CursorPage,
  InteractionResponse,
  NotificationResponse,
  RsvpMember,
  RsvpResponse,
  RsvpStatus,
  RsvpSummary,
  SavedItem,
  SavedResponse,
  UnreadCount,
} from "../types/social.types";

const content = (id: string) =>
  `/api/sharing/contents/${encodeURIComponent(id)}`;
const rsvp = (id: string) =>
  `/api/sharing/schedules/${encodeURIComponent(id)}/rsvp`;
export const socialApi = {
  report: async (id: string, reason: ContentReportReason, details?: string) =>
    (
      await httpClient.post<ContentReportResponse>(content(id) + "/reports", {
        reason,
        details: details?.trim() || null,
      })
    ).data,
  adminReports: async (
    status: ContentReportStatus,
    page: number,
    signal?: AbortSignal
  ) =>
    (
      await httpClient.get<SharingPage<ContentReportResponse>>(
        "/api/admin/sharing/reports",
        { params: { status, page, pageSize: 20 }, signal }
      )
    ).data,
  handleReport: async (
    id: string,
    status: Exclude<ContentReportStatus, "Open">
  ) =>
    (
      await httpClient.post<ContentReportResponse>(
        `/api/admin/sharing/reports/${encodeURIComponent(id)}/handle`,
        { status }
      )
    ).data,
  like: async (id: string, liked: boolean) =>
    (
      await httpClient.request<InteractionResponse>({
        url: content(id) + "/like",
        method: liked ? "PUT" : "DELETE",
      })
    ).data,
  save: async (id: string, saved: boolean) =>
    (
      await httpClient.request<SavedResponse>({
        url: content(id) + "/saved",
        method: saved ? "PUT" : "DELETE",
      })
    ).data,
  saved: async (page: number, signal?: AbortSignal) =>
    (
      await httpClient.get<SharingPage<SavedItem>>(
        "/api/sharing/contents/saved",
        { params: { page, pageSize: 10 }, signal }
      )
    ).data,
  comments: async (
    id: string,
    sort: string,
    cursor?: string,
    signal?: AbortSignal
  ) =>
    (
      await httpClient.get<CursorPage<CommentResponse>>(
        content(id) + "/comments",
        { params: { sort, cursor, pageSize: 20 }, signal }
      )
    ).data,
  createComment: async (id: string, bodyMarkdown: string, parentId?: string) =>
    (
      await httpClient.post<CommentResponse>(
        parentId
          ? `/api/sharing/comments/${parentId}/replies`
          : content(id) + "/comments",
        { bodyMarkdown }
      )
    ).data,
  editComment: async (id: string, bodyMarkdown: string, version: number) =>
    (
      await httpClient.put<CommentResponse>(`/api/sharing/comments/${id}`, {
        bodyMarkdown,
        version,
      })
    ).data,
  deleteComment: async (id: string) => {
    await httpClient.delete(`/api/sharing/comments/${id}`);
  },
  moderate: async (id: string, reason: string | null) => {
    await httpClient.post(
      `/api/admin/sharing/comments/${id}/${reason === null ? "restore" : "hide"}`,
      reason === null ? undefined : { reason }
    );
  },
  notifications: async (
    unread: boolean,
    cursor?: string,
    signal?: AbortSignal
  ) =>
    (
      await httpClient.get<CursorPage<NotificationResponse>>(
        "/api/notifications",
        {
          params: {
            cursor,
            pageSize: 20,
            ...(unread ? { isRead: false } : {}),
          },
          signal,
        }
      )
    ).data,
  unread: async (signal?: AbortSignal) =>
    (
      await httpClient.get<UnreadCount>("/api/notifications/unread-count", {
        signal,
      })
    ).data,
  read: async (id?: string) =>
    (
      await httpClient.patch<UnreadCount>(
        id ? `/api/notifications/${id}/read` : "/api/notifications/read-all"
      )
    ).data,
  rsvpMine: async (
    id: string,
    signal?: AbortSignal
  ): Promise<RsvpResponse | null> => {
    const response = await httpClient.get<RsvpResponse>(rsvp(id) + "/me", {
      signal,
    });
    return response.status === 204 ? null : response.data;
  },
  rsvpUpdate: async (id: string, status: RsvpStatus, version?: number) =>
    (
      await httpClient.put<RsvpResponse>(rsvp(id), {
        status,
        ...(version !== undefined ? { version } : {}),
      })
    ).data,
  rsvpWithdraw: async (id: string, version: number) => {
    await httpClient.delete(rsvp(id), {
      headers: { "If-Match": `"${version}"` },
    });
  },
  rsvpSummary: async (id: string, signal?: AbortSignal) =>
    (
      await httpClient.get<RsvpSummary>(
        `/api/admin/sharing/schedules/${id}/rsvp-summary`,
        { signal }
      )
    ).data,
  rsvpMembers: async (id: string, cursor?: string, signal?: AbortSignal) =>
    (
      await httpClient.get<CursorPage<RsvpMember>>(
        `/api/admin/sharing/schedules/${id}/rsvps`,
        { params: { cursor, pageSize: 20 }, signal }
      )
    ).data,
};
