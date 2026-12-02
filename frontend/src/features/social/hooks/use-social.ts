"use client";
import {
  keepPreviousData,
  useInfiniteQuery,
  useMutation,
  useQuery,
  useQueryClient,
} from "@tanstack/react-query";
import { sharingKeys } from "@/features/sharing";
import { socialApi } from "../api/social.api";
import { socialKeys } from "../queries/social.keys";
import type {
  ContentReportReason,
  ContentReportStatus,
  InteractionResponse,
  RsvpResponse,
  RsvpStatus,
  SavedResponse,
} from "../types/social.types";

// Patch only server-returned interaction fields, across detail/page/infinite-page wrappers.
export function patchContent(
  value: unknown,
  id: string,
  patch: object
): unknown {
  if (!value || typeof value !== "object") return value;
  if (Array.isArray(value))
    return value.map((item) => patchContent(item, id, patch));
  if ("id" in value && value.id === id && "slug" in value)
    return { ...value, ...patch };
  const result: Record<string, unknown> = { ...value };
  for (const key of ["pages", "items", "content"])
    if (key in result) result[key] = patchContent(result[key], id, patch);
  return result;
}
export function useInteraction(id: string, action: "like" | "save") {
  const cache = useQueryClient();
  return useMutation<InteractionResponse | SavedResponse, Error, boolean>({
    mutationKey: socialKeys.interaction(id, action),
    retry: false,
    mutationFn: (next: boolean) =>
      action === "like" ? socialApi.like(id, next) : socialApi.save(id, next),
    onSuccess: (data: InteractionResponse | SavedResponse) => {
      const patch =
        "likeCount" in data
          ? {
              likeCount: data.likeCount,
              isLikedByCurrentUser: data.isLikedByCurrentUser,
            }
          : { isSavedByCurrentUser: data.isSavedByCurrentUser };
      cache.setQueriesData({ queryKey: sharingKeys.contents.all() }, (old) =>
        patchContent(old, id, patch)
      );
      cache.setQueriesData({ queryKey: socialKeys.saved() }, (old) =>
        patchContent(old, id, patch)
      );
    },
    onSettled: () => {
      void cache.invalidateQueries({ queryKey: sharingKeys.contents.all() });
      void cache.invalidateQueries({ queryKey: socialKeys.saved() });
    },
  });
}
export function useNotifications(unread = false, enabled = true) {
  return useInfiniteQuery({
    queryKey: socialKeys.notificationList(unread),
    initialPageParam: undefined as string | undefined,
    queryFn: ({ pageParam, signal }) =>
      socialApi.notifications(unread, pageParam, signal),
    getNextPageParam: (page) => page.nextCursor ?? undefined,
    enabled,
  });
}
export function useUnreadCount() {
  return useQuery({
    queryKey: socialKeys.unread(),
    queryFn: ({ signal }) => socialApi.unread(signal),
    refetchOnWindowFocus: true,
  });
}
export function useMarkRead() {
  const cache = useQueryClient();
  return useMutation({
    mutationFn: (id?: string) => socialApi.read(id),
    retry: false,
    onSuccess: () =>
      cache.invalidateQueries({ queryKey: socialKeys.notifications() }),
  });
}
export function useComments(id: string, sort: "oldest" | "newest") {
  return useInfiniteQuery({
    queryKey: socialKeys.commentList(id, sort),
    initialPageParam: undefined as string | undefined,
    queryFn: ({ pageParam, signal }) =>
      socialApi.comments(id, sort, pageParam, signal),
    getNextPageParam: (page) => page.nextCursor ?? undefined,
  });
}
export type CommentAction =
  | { action: "create"; body: string; parentId?: string }
  | { action: "edit"; id: string; body: string; version: number }
  | { action: "delete"; id: string }
  | { action: "moderate"; id: string; reason: string | null };
export function useCommentMutation(contentId: string) {
  const cache = useQueryClient();
  return useMutation({
    retry: false,
    mutationFn: async (input: CommentAction) => {
      switch (input.action) {
        case "create":
          return socialApi.createComment(contentId, input.body, input.parentId);
        case "edit":
          return socialApi.editComment(input.id, input.body, input.version);
        case "delete":
          return socialApi.deleteComment(input.id);
        case "moderate":
          return socialApi.moderate(input.id, input.reason);
      }
    },
    onSettled: () => {
      void cache.invalidateQueries({
        queryKey: socialKeys.comments(contentId),
      });
      void cache.invalidateQueries({ queryKey: sharingKeys.contents.all() });
    },
  });
}
export function useSaved() {
  return useInfiniteQuery({
    queryKey: socialKeys.saved(),
    initialPageParam: 1,
    refetchInterval: 60_000,
    refetchIntervalInBackground: false,
    queryFn: ({ pageParam, signal }) => socialApi.saved(pageParam, signal),
    getNextPageParam: (page) =>
      page.page * page.pageSize < page.totalCount ? page.page + 1 : undefined,
  });
}
export function useRsvp(id: string) {
  return useQuery({
    queryKey: socialKeys.rsvpMine(id),
    queryFn: ({ signal }) => socialApi.rsvpMine(id, signal),
  });
}
export function useRsvpMutation(id: string) {
  const cache = useQueryClient();
  return useMutation<
    RsvpResponse | void,
    Error,
    | { status: RsvpStatus; version?: number }
    | { withdraw: true; version: number }
  >({
    retry: false,
    mutationFn: (input) =>
      "withdraw" in input
        ? socialApi.rsvpWithdraw(id, input.version)
        : socialApi.rsvpUpdate(id, input.status, input.version),
    onSettled: () => cache.invalidateQueries({ queryKey: socialKeys.rsvp(id) }),
  });
}
export function useRsvpSummary(id: string) {
  return useQuery({
    queryKey: socialKeys.rsvpSummary(id),
    queryFn: ({ signal }) => socialApi.rsvpSummary(id, signal),
  });
}
export function useRsvpMembers(id: string) {
  return useInfiniteQuery({
    queryKey: socialKeys.rsvpMembers(id),
    initialPageParam: undefined as string | undefined,
    queryFn: ({ pageParam, signal }) =>
      socialApi.rsvpMembers(id, pageParam, signal),
    getNextPageParam: (page) => page.nextCursor ?? undefined,
  });
}

export function useReportContent(contentId: string) {
  return useMutation({
    retry: false,
    mutationFn: ({
      reason,
      details,
    }: {
      reason: ContentReportReason;
      details?: string;
    }) => socialApi.report(contentId, reason, details),
  });
}
export function useAdminReports(status: ContentReportStatus, page: number) {
  return useQuery({
    queryKey: socialKeys.reportList(status, page),
    queryFn: ({ signal }) => socialApi.adminReports(status, page, signal),
    placeholderData: keepPreviousData,
  });
}
export function useHandleReport() {
  const cache = useQueryClient();
  return useMutation({
    retry: false,
    mutationFn: ({
      id,
      status,
    }: {
      id: string;
      status: Exclude<ContentReportStatus, "Open">;
    }) => socialApi.handleReport(id, status),
    onSettled: () =>
      cache.invalidateQueries({ queryKey: socialKeys.reports() }),
  });
}
