import {
  useInfiniteQuery,
  useMutation,
  useQuery,
  useQueryClient,
} from "@tanstack/react-query";
import { getRoadmapsApi } from "@/features/roadmap/api/roadmap.api";
import { roadmapKeys } from "@/features/roadmap/queries/roadmap.keys";
import { getMineContentsApi } from "@/features/sharing/api/sharing-content.api";
import { sharingKeys } from "@/features/sharing/queries/sharing.keys";
import { assignmentsApi as api } from "../api/assignments";
import { assignmentKeys as keys } from "../queries/keys";
import type { ListFilter } from "../types";

export function useDepartments() {
  return useQuery({
    queryKey: keys.departments,
    queryFn: ({ signal }) => api.departments(signal),
    staleTime: 0,
  });
}
export function useAssignments(filter: ListFilter, enabled: boolean) {
  return useQuery({
    queryKey: keys.list(filter),
    queryFn: ({ signal }) => api.list(filter, signal),
    enabled,
  });
}
export function useAssignment(id: string) {
  return useQuery({
    queryKey: keys.detail(id),
    queryFn: ({ signal }) => api.detail(id, signal),
    staleTime: 0,
  });
}
export function useMembers(id: string) {
  return useQuery({
    queryKey: keys.members(id),
    queryFn: ({ signal }) => api.members(id, signal),
    enabled: !!id,
  });
}
export function useSubmissions(id: string) {
  return useQuery({
    queryKey: keys.submissions(id),
    queryFn: ({ signal }) => api.submissions(id, signal),
    staleTime: 0,
  });
}
export function useAssignmentMutation<Result, Input>(
  mutationFn: (input: Input) => Promise<Result>,
  onSuccess?: (result: Result) => void
) {
  const client = useQueryClient();
  return useMutation({
    mutationFn,
    onSuccess: async (result) => {
      onSuccess?.(result);
      await client.invalidateQueries({ queryKey: keys.all });
    },
  });
}

export function useAssignmentRoadmaps() {
  return useInfiniteQuery({
    queryKey: [...roadmapKeys.lists(), "assignment-options"],
    queryFn: ({ signal, pageParam }) =>
      getRoadmapsApi({ page: pageParam, pageSize: 100 }, signal),
    initialPageParam: 1,
    getNextPageParam: (last) =>
      last.page < last.totalPages ? last.page + 1 : undefined,
  });
}

export function useOwnPosts(userId: string | undefined) {
  return useInfiniteQuery({
    queryKey: [
      ...sharingKeys.contents.mineLists(),
      "assignment-options",
      userId,
    ],
    queryFn: ({ signal, pageParam }) =>
      getMineContentsApi(
        { status: "Published", page: pageParam, pageSize: 100 },
        signal
      ),
    enabled: !!userId,
    initialPageParam: 1,
    getNextPageParam: (last) =>
      last.page * last.pageSize < last.totalCount ? last.page + 1 : undefined,
    select: (result) =>
      result.pages
        .flatMap((p) => p.items)
        .filter((post) =>
          post.authors.some((a) => a.userId === userId && a.role === "Owner")
        ),
  });
}
