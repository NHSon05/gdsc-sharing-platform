"use client";

import { useState, type FormEvent } from "react";
import { Button } from "@/components/ui/button";
import { Dropdown } from "@/components/ui/dropdown";
import { TextField, Textarea } from "@/components/ui/input";
import { useTranslation } from "@/core/i18n/i18n.context";
import { useSessionStore } from "@/core/session/session.store";
import { selectCurrentUser } from "@/core/session/session.selectors";
import { assignmentsApi } from "../api/assignments";
import { useAssignmentMutation, useOwnPosts } from "../hooks/use-assignments";
import type { Assignment, SubmissionInput } from "../types";
import { AssignmentError, Status, WorkLinks } from "./Common";

export function SubmissionForm({ item }: { item: Assignment }) {
  const {
    dict: { assignments: t },
  } = useTranslation();
  const current = item.mySubmission;
  const editable =
    item.status === "Published" && current?.status !== "Approved";
  return (
    <section className="bg-card space-y-4 rounded-2xl border p-5 shadow-xs">
      <div className="flex flex-wrap items-center justify-between gap-2">
        <h2 className="text-lg font-semibold">{t.work}</h2>
        <Status value={current?.status ?? "NotSubmitted"} />
      </div>
      {current && <WorkLinks row={current} />}
      {current?.reviewNote && (
        <div className="bg-muted rounded-xl p-4 text-sm">
          <h3 className="font-semibold">{t.feedback}</h3>
          <p className="mt-1 [overflow-wrap:anywhere] whitespace-pre-wrap">
            {current.reviewNote}
          </p>
        </div>
      )}
      {editable && <WorkForm key={current?.version ?? "new"} item={item} />}
    </section>
  );
}

function WorkForm({ item }: { item: Assignment }) {
  const {
    dict: { assignments: t },
  } = useTranslation();
  const user = useSessionStore(selectCurrentUser);
  const posts = useOwnPosts(user?.id);
  const current = item.mySubmission;
  const [post, setPost] = useState(current?.sharingContent?.id ?? "");
  const [url, setUrl] = useState(current?.url ?? "");
  const [note, setNote] = useState(current?.note ?? "");
  const save = useAssignmentMutation((body: SubmissionInput) =>
    assignmentsApi.submit(item, body)
  );
  const options = (posts.data ?? []).map((p) => ({
    value: p.id,
    label: p.title,
  }));
  if (
    current?.sharingContent &&
    !options.some((p) => p.value === current.sharingContent?.id)
  )
    options.unshift({
      value: current.sharingContent.id,
      label: current.sharingContent.title,
    });
  function submit(event: FormEvent) {
    event.preventDefault();
    if (save.isPending || (!post && !url.trim())) return;
    save.mutate({
      sharingContentId: post || null,
      url: url.trim() || null,
      note: note.trim() || null,
    });
  }
  return (
    <form className="space-y-4 text-sm" onSubmit={submit}>
      <div className="space-y-2">
        <p className="font-medium">{t.post}</p>
        <Dropdown
          label={t.post}
          value={post}
          options={[{ label: t.choosePost, value: "" }, ...options]}
          onValueChange={setPost}
          disabled={!options.length}
        />
        {posts.hasNextPage && (
          <Button
            type="button"
            size="sm"
            variant="ghost"
            loading={posts.isFetchingNextPage}
            onClick={() => posts.fetchNextPage()}
          >
            {t.loadMore}
          </Button>
        )}
        {posts.isSuccess && !options.length && !posts.hasNextPage && (
          <p className="text-muted-foreground text-xs">{t.noPosts}</p>
        )}
        <AssignmentError error={posts.error} retry={posts.refetch} />
      </div>
      <TextField
        type="url"
        required={!post}
        pattern="https?://.+"
        maxLength={2048}
        label={t.url}
        placeholder="https://"
        value={url}
        onChange={(event) => setUrl(event.target.value)}
      />
      <label className="block space-y-2 font-medium">
        <span>{t.note}</span>
        <Textarea
          rows={3}
          maxLength={2000}
          value={note}
          onChange={(event) => setNote(event.target.value)}
        />
      </label>
      <AssignmentError error={save.error} />
      <Button
        variant="brand"
        type="submit"
        disabled={!post && !url.trim()}
        loading={save.isPending}
      >
        {current ? t.resubmit : t.submit}
      </Button>
    </form>
  );
}
