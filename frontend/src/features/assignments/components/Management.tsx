"use client";

import { useState } from "react";
import { useRouter } from "next/navigation";
import { Pencil, Send, Trash2 } from "lucide-react";
import { Button } from "@/components/ui/button";
import {
  Dialog,
  DialogContent,
  DialogTitle,
  DialogDescription,
  DialogFooter,
} from "@/components/ui/dialog";
import { Textarea } from "@/components/ui/input";
import { LoadingState } from "@/components/ui/loading-state";
import { EmptyState } from "@/components/ui/empty-state";
import { useTranslation } from "@/core/i18n/i18n.context";
import { assignmentsApi } from "../api/assignments";
import {
  useAssignmentMutation,
  useDepartments,
  useSubmissions,
} from "../hooks/use-assignments";
import type { Assignment, Decision, Submission } from "../types";
import { AssignmentEditor } from "./AssignmentEditor";
import { AssignmentError, Status, WorkLinks } from "./Common";

type Action = "publish" | "close" | "delete";
export function Management({ item }: { item: Assignment }) {
  const {
    dict: { assignments: t },
  } = useTranslation();
  const router = useRouter();
  const departments = useDepartments();
  const rows = useSubmissions(item.id);
  const [edit, setEdit] = useState<Assignment | null>(null);
  const [action, setAction] = useState<Action | null>(null);
  const change = useAssignmentMutation(
    (next: Action) => assignmentsApi.transition(item, next),
    () => {
      setAction(null);
      if (action === "delete") router.replace("/assignments?tab=managed");
    }
  );
  const draft = item.status === "Draft";
  return (
    <section className="bg-card space-y-5 rounded-2xl border p-5 shadow-xs">
      {item.status !== "Closed" && (
        <div className="flex flex-wrap gap-2">
          <Button
            variant="outline"
            disabled={!rows.data || !departments.data}
            onClick={() => setEdit(item)}
          >
            <Pencil />
            {t.edit}
          </Button>
          {draft ? (
            <>
              <Button
                variant="brand"
                disabled={!item.assigneeCount}
                onClick={() => setAction("publish")}
              >
                <Send />
                {t.publish}
              </Button>
              <Button
                variant="ghost"
                className="text-red-600"
                onClick={() => setAction("delete")}
              >
                <Trash2 />
                {t.delete}
              </Button>
            </>
          ) : (
            <Button variant="outline" onClick={() => setAction("close")}>
              {t.close}
            </Button>
          )}
        </div>
      )}
      {draft && !item.assigneeCount && (
        <p className="text-muted-foreground text-sm">{t.noAssignees}</p>
      )}
      <AssignmentError error={departments.error} retry={departments.refetch} />
      <h2 className="text-lg font-semibold">
        {t.submissions} · {item.submittedCount}/{item.assigneeCount}
      </h2>
      {rows.isPending ? (
        <LoadingState />
      ) : rows.error ? (
        <AssignmentError error={rows.error} retry={rows.refetch} />
      ) : rows.data.length ? (
        <SubmissionsTable id={item.id} rows={rows.data} />
      ) : (
        <EmptyState title={t.noWork} />
      )}
      {edit && departments.data && rows.data && (
        <AssignmentEditor
          current={edit}
          departments={departments.data}
          rows={rows.data}
          onClose={() => setEdit(null)}
        />
      )}
      {action && (
        <Dialog
          open
          onOpenChange={(open) => {
            if (!open && !change.isPending) {
              setAction(null);
              change.reset();
            }
          }}
        >
          <DialogContent>
            <DialogTitle>{t[action]}</DialogTitle>
            <DialogDescription>{t[`${action}Prompt`]}</DialogDescription>
            <AssignmentError error={change.error} />
            <DialogFooter>
              <Button
                variant="outline"
                disabled={change.isPending}
                onClick={() => {
                  setAction(null);
                  change.reset();
                }}
              >
                {t.cancel}
              </Button>
              <Button
                variant={action === "delete" ? "destructive" : "brand"}
                loading={change.isPending}
                onClick={() => change.mutate(action)}
              >
                {t[action]}
              </Button>
            </DialogFooter>
          </DialogContent>
        </Dialog>
      )}
    </section>
  );
}

function SubmissionsTable({ id, rows }: { id: string; rows: Submission[] }) {
  const {
    locale,
    dict: { assignments: t },
  } = useTranslation();
  const [review, setReview] = useState<{
    row: Submission;
    decision: Decision;
  } | null>(null);
  const [note, setNote] = useState("");
  const save = useAssignmentMutation(
    ({ row, decision }: { row: Submission; decision: Decision }) =>
      assignmentsApi.review(id, row, decision, note.trim() || null),
    () => setReview(null)
  );
  return (
    <>
      <div className="overflow-x-auto">
        <table className="w-full text-left text-sm">
          <thead className="text-muted-foreground text-xs">
            <tr>
              {(["person", "status", "time", "link", "review"] as const).map(
                (key) => (
                  <th className="pr-4 pb-3" scope="col" key={key}>
                    {t[key]}
                  </th>
                )
              )}
            </tr>
          </thead>
          <tbody>
            {rows.map((row) => (
              <tr className="border-t align-top" key={row.user.id}>
                <th scope="row" className="min-w-28 py-4 pr-4 font-medium">
                  {row.user.displayName}
                </th>
                <td className="py-4 pr-4">
                  <Status value={row.status} />
                  {row.isLate && (
                    <span className="mt-1 block text-xs font-semibold text-red-600">
                      {t.late}
                    </span>
                  )}
                </td>
                <td className="min-w-32 py-4 pr-4 text-xs">
                  {row.submittedAtUtc ? (
                    <time dateTime={row.submittedAtUtc}>
                      {new Date(row.submittedAtUtc).toLocaleString(locale, {
                        dateStyle: "medium",
                        timeStyle: "short",
                      })}
                    </time>
                  ) : (
                    "—"
                  )}
                </td>
                <td className="max-w-52 min-w-28 py-4 pr-4">
                  <WorkLinks row={row} />
                </td>
                <td className="max-w-52 py-4">
                  <div className="flex flex-wrap gap-2">
                    {row.status === "Submitted" &&
                      (["Approve", "RequestChanges"] as const).map(
                        (decision) => (
                          <Button
                            key={decision}
                            size="sm"
                            variant={
                              decision === "Approve" ? "brand" : "outline"
                            }
                            onClick={() => {
                              setNote("");
                              save.reset();
                              setReview({ row, decision });
                            }}
                          >
                            {t[decision]}
                          </Button>
                        )
                      )}
                    {row.reviewNote && (
                      <p className="text-muted-foreground text-xs [overflow-wrap:anywhere] whitespace-pre-wrap">
                        {row.reviewNote}
                      </p>
                    )}
                  </div>
                </td>
              </tr>
            ))}
          </tbody>
        </table>
      </div>
      {review && (
        <Dialog
          open
          onOpenChange={(open) => {
            if (!open && !save.isPending) setReview(null);
          }}
        >
          <DialogContent>
            <DialogTitle>{t[review.decision]}</DialogTitle>
            <DialogDescription>{review.row.user.displayName}</DialogDescription>
            <form
              className="mt-4 space-y-4"
              onSubmit={(event) => {
                event.preventDefault();
                if (!save.isPending) save.mutate(review);
              }}
            >
              <label className="block space-y-2 text-sm font-medium">
                <span>{review.decision === "Approve" ? t.note : t.reason}</span>
                <Textarea
                  required={review.decision === "RequestChanges"}
                  maxLength={2000}
                  value={note}
                  onChange={(e) => setNote(e.target.value)}
                  rows={4}
                />
              </label>
              <AssignmentError error={save.error} />
              <DialogFooter>
                <Button
                  type="button"
                  variant="outline"
                  disabled={save.isPending}
                  onClick={() => setReview(null)}
                >
                  {t.cancel}
                </Button>
                <Button
                  type="submit"
                  variant="brand"
                  disabled={
                    review.decision === "RequestChanges" && !note.trim()
                  }
                  loading={save.isPending}
                >
                  {t[review.decision]}
                </Button>
              </DialogFooter>
            </form>
          </DialogContent>
        </Dialog>
      )}
    </>
  );
}
