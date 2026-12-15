import { httpClient } from "@/core/http/http-client";
import type {
  Assignment,
  AssignmentPage,
  AssignmentInput,
  Decision,
  Department,
  Person,
  Submission,
  SubmissionInput,
  ListFilter,
} from "../types";

const root = "/api/v1/assignments";
const versioned = (version: number) => ({
  headers: { "If-Match": `"${version}"` },
});

export const assignmentsApi = {
  async list({ page, state }: ListFilter, signal: AbortSignal) {
    const manage = state === "managed";
    return (
      await httpClient.get<AssignmentPage>(
        `${root}/${manage ? "managed" : "mine"}`,
        { params: { page, state: manage ? undefined : state }, signal }
      )
    ).data;
  },
  async detail(id: string, signal: AbortSignal) {
    return (
      await httpClient.get<Assignment>(`${root}/${encodeURIComponent(id)}`, {
        signal,
      })
    ).data;
  },
  async departments(signal: AbortSignal) {
    return (
      await httpClient.get<Department[]>(`${root}/managed/departments`, {
        signal,
      })
    ).data;
  },
  async members(departmentId: string, signal: AbortSignal) {
    return (
      await httpClient.get<Person[]>(
        `${root}/managed/departments/${departmentId}/members`,
        { signal }
      )
    ).data;
  },
  async submissions(id: string, signal: AbortSignal) {
    return (
      await httpClient.get<Submission[]>(`${root}/${id}/submissions`, {
        signal,
      })
    ).data;
  },
  async save(input: AssignmentInput, current?: Assignment) {
    return current
      ? (
          await httpClient.patch<Assignment>(
            `${root}/${current.id}`,
            input,
            versioned(current.version)
          )
        ).data
      : (await httpClient.post<Assignment>(root, input)).data;
  },
  async transition(item: Assignment, action: "publish" | "close" | "delete") {
    const path = `${root}/${item.id}`;
    if (action === "delete")
      await httpClient.delete(path, versioned(item.version));
    else
      await httpClient.post(`${path}/${action}`, null, versioned(item.version));
  },
  async submit(item: Assignment, input: SubmissionInput) {
    const version = item.mySubmission?.version;
    return (
      await httpClient.put<Submission>(
        `${root}/${item.id}/submission`,
        input,
        version == null ? {} : versioned(version)
      )
    ).data;
  },
  async review(
    id: string,
    row: Submission,
    decision: Decision,
    note: string | null
  ) {
    if (row.version === null) throw new Error("Missing submission version");
    return (
      await httpClient.post<Submission>(
        `${root}/${id}/submissions/${row.user.id}/review`,
        { decision, note },
        versioned(row.version)
      )
    ).data;
  },
};
