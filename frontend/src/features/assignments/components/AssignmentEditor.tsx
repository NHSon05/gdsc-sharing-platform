"use client";

import { useState, type FormEvent } from "react";
import { useRouter } from "next/navigation";
import { format } from "date-fns";
import { Button } from "@/components/ui/button";
import {
  Dialog,
  DialogContent,
  DialogTitle,
  DialogFooter,
} from "@/components/ui/dialog";
import { Dropdown } from "@/components/ui/dropdown";
import { MultiSelect } from "@/components/ui/multi-select";
import { TextField, Textarea } from "@/components/ui/input";
import { LoadingState } from "@/components/ui/loading-state";
import { useTranslation } from "@/core/i18n/i18n.context";
import { useRoadmapDetailQuery } from "@/features/roadmap/hooks/use-roadmap-detail-query";
import { assignmentsApi } from "../api/assignments";
import {
  useAssignmentMutation,
  useAssignmentRoadmaps,
  useMembers,
} from "../hooks/use-assignments";
import type {
  Assignment,
  AssignmentInput,
  Department,
  Submission,
} from "../types";
import { AssignmentError } from "./Common";

interface EditorProps {
  departments: Department[];
  current?: Assignment;
  rows?: Submission[];
  onClose: () => void;
}
export function AssignmentEditor({
  departments,
  current,
  rows = [],
  onClose,
}: EditorProps) {
  const {
    dict: { assignments: t },
  } = useTranslation();
  const router = useRouter();
  const [department, setDepartment] = useState(
    current?.department.id ??
      (departments.length === 1 ? departments[0].id : "")
  );
  const [ids, setIds] = useState(() => rows.map((row) => row.user.id));
  const [roadmap, setRoadmap] = useState(
    current?.roadmapNode?.roadmapSlug ?? ""
  );
  const [node, setNode] = useState(current?.roadmapNode?.id ?? "");
  const [title, setTitle] = useState(current?.title ?? "");
  const members = useMembers(department);
  const maps = useAssignmentRoadmaps();
  const details = useRoadmapDetailQuery(roadmap);
  const save = useAssignmentMutation(
    (body: AssignmentInput) => assignmentsApi.save(body, current),
    (saved) => {
      onClose();
      if (!current) router.push("/assignments/" + saved.id + "?tab=managed");
    }
  );
  const locked = rows.some(
    (row) => row.status !== "NotSubmitted" && !ids.includes(row.user.id)
  );
  const options = new Map(
    (members.data ?? []).map((user) => [user.id, user.displayName])
  );
  if (department === current?.department.id)
    for (const { user } of rows) options.set(user.id, user.displayName);
  function submit(event: FormEvent<HTMLFormElement>) {
    event.preventDefault();
    if (save.isPending || locked || !title.trim()) return;
    const data = new FormData(event.currentTarget);
    const due = String(data.get("due"));
    save.mutate({
      title: title.trim(),
      departmentId: department,
      assigneeIds: ids,
      dueAtUtc:
        current &&
        format(new Date(current.dueAtUtc), "yyyy-MM-dd'T'HH:mm") === due
          ? current.dueAtUtc
          : new Date(due).toISOString(),
      instructions: String(data.get("instructions")).trim() || null,
      roadmapNodeId: node || null,
    });
  }
  return (
    <Dialog
      open
      onOpenChange={(open) => {
        if (!open && !save.isPending) onClose();
      }}
    >
      <DialogContent className="max-w-2xl">
        <DialogTitle>{current ? t.edit : t.create}</DialogTitle>
        <form onSubmit={submit} className="mt-5 space-y-4 text-sm">
          <div className="grid gap-4 sm:grid-cols-2">
            <div className="space-y-2">
              <p className="font-medium">{t.department}</p>
              <Dropdown
                label={t.department}
                value={department}
                options={departments.map((d) => ({
                  value: d.id,
                  label: d.name,
                }))}
                onValueChange={(id) => {
                  if (id !== department) {
                    setDepartment(id);
                    setIds([]);
                  }
                }}
                placeholder={t.chooseDepartment}
                required
              />
            </div>
            <TextField
              label={t.due}
              required
              name="due"
              type="datetime-local"
              defaultValue={
                current
                  ? format(new Date(current.dueAtUtc), "yyyy-MM-dd'T'HH:mm")
                  : undefined
              }
            />
          </div>
          <TextField
            label={t.name}
            required
            maxLength={200}
            value={title}
            onChange={(e) => setTitle(e.target.value)}
            error={title && !title.trim() ? t.required : false}
          />
          <label className="block space-y-2 font-medium">
            <span>{t.instructions}</span>
            <Textarea
              name="instructions"
              maxLength={20000}
              rows={4}
              defaultValue={current?.instructions ?? ""}
            />
          </label>
          <div className="grid gap-4 sm:grid-cols-2">
            <div className="space-y-2">
              <p className="font-medium">{t.roadmap}</p>
              <Dropdown
                label={t.roadmap}
                value={roadmap}
                disabled={maps.isPending}
                options={[
                  { value: "", label: t.none },
                  ...(maps.data?.pages
                    .flatMap((p) => p.items)
                    .map((m) => ({ value: m.slug, label: m.title })) ?? []),
                ]}
                onValueChange={(slug) => {
                  if (slug !== roadmap) {
                    setRoadmap(slug);
                    setNode("");
                  }
                }}
              />
              {maps.hasNextPage && (
                <Button
                  type="button"
                  size="sm"
                  variant="ghost"
                  loading={maps.isFetchingNextPage}
                  onClick={() => maps.fetchNextPage()}
                >
                  {t.loadMore}
                </Button>
              )}
              <AssignmentError error={maps.error} retry={maps.refetch} />
            </div>
            <div className="space-y-2">
              <p className="font-medium">{t.node}</p>
              <Dropdown
                label={t.node}
                value={node}
                disabled={!roadmap || details.isPending}
                options={[
                  { value: "", label: t.none },
                  ...(details.data?.nodes
                    .filter((n) => n.isActive)
                    .map((n) => ({ value: n.id, label: n.title })) ?? []),
                ]}
                onValueChange={setNode}
              />
              <AssignmentError error={details.error} retry={details.refetch} />
            </div>
          </div>
          <fieldset className="space-y-2">
            <legend className="font-medium">
              {t.assignees} ({ids.length})
            </legend>
            {members.isLoading ? (
              <LoadingState className="min-h-12" />
            ) : (
              <>
                <AssignmentError
                  error={members.error}
                  retry={members.refetch}
                />
                <MultiSelect
                  options={Array.from(options, ([value, label]) => ({
                    value,
                    label,
                  }))}
                  value={ids}
                  onChange={setIds}
                  placeholder={t.select}
                  searchPlaceholder={t.search}
                  disabled={!options.size}
                />
                {locked && (
                  <p role="alert" className="text-red-600">
                    {t.locked}
                  </p>
                )}
                {members.data?.length === 0 ? (
                  <p className="text-muted-foreground">{t.noMembers}</p>
                ) : (
                  <Button
                    variant="subtle"
                    size="sm"
                    type="button"
                    disabled={!members.data?.length}
                    onClick={() =>
                      setIds([
                        ...new Set([
                          ...ids,
                          ...(members.data ?? []).map((m) => m.id),
                        ]),
                      ])
                    }
                  >
                    {t.whole}
                  </Button>
                )}
              </>
            )}
          </fieldset>
          <AssignmentError error={save.error} />
          <DialogFooter>
            <Button
              variant="outline"
              type="button"
              disabled={save.isPending}
              onClick={onClose}
            >
              {t.cancel}
            </Button>
            <Button
              variant="brand"
              type="submit"
              disabled={!title.trim() || !department || !members.data || locked}
              loading={save.isPending}
            >
              {current ? t.save : t.saveDraft}
            </Button>
          </DialogFooter>
        </form>
      </DialogContent>
    </Dialog>
  );
}
