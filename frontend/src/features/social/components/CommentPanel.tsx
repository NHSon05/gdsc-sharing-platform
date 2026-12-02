"use client";
import { useEffect, useRef, useState } from "react";
import { Button } from "@/components/ui/button";
import { MarkdownViewer } from "@/features/sharing";
import { useSessionStore } from "@/core/session/session.store";
import { useComments, useCommentMutation } from "../hooks/use-social";
import type { CommentResponse } from "../types/social.types";
import { LoadMore, SocialError } from "./SocialFeedback";
import { useRealtimeGroup } from "../realtime/RealtimeProvider";
import { UserAvatar } from "@/components/ui/user-avatar";

function CommentForm({
  label,
  initial = "",
  pending,
  error,
  submit,
  cancel,
}: {
  label: string;
  initial?: string;
  pending: boolean;
  error: unknown;
  submit: (body: string) => Promise<unknown>;
  cancel?: () => void;
}) {
  const [body, setBody] = useState(initial);
  return (
    <form
      className="space-y-2"
      onSubmit={async (e) => {
        e.preventDefault();
        if (!body.trim() || pending) return;
        try {
          await submit(body.trim());
          setBody("");
        } catch {
          /* Keep the draft for retry. */
        }
      }}
    >
      <label className="block space-y-1 text-sm font-medium">
        {label}
        <textarea
          value={body}
          onChange={(e) => setBody(e.target.value)}
          maxLength={2000}
          required
          rows={3}
          disabled={pending}
          className="border-input bg-background focus-visible:outline-ring w-full rounded-lg border p-3 text-sm font-normal focus-visible:outline-2"
        />
      </label>
      <p className="text-muted-foreground text-xs">
        {body.length}/2,000 · Markdown supported. HTML is not allowed.
      </p>
      <SocialError error={error} />
      <div className="flex gap-2">
        <Button type="submit" size="sm" disabled={pending || !body.trim()}>
          {pending ? "Saving…" : "Submit"}
        </Button>
        {cancel && (
          <Button type="button" size="sm" variant="ghost" onClick={cancel}>
            Cancel
          </Button>
        )}
      </div>
    </form>
  );
}
type CommentMode =
  | { kind: "edit"; body: string; version: number }
  | { kind: "reply" | "hide" | "delete" };

function CommentItem({
  comment,
  contentId,
  canWrite,
}: {
  comment: CommentResponse;
  contentId: string;
  canWrite: boolean;
}) {
  const user = useSessionStore((s) => s.user);
  const [mode, setMode] = useState<CommentMode | null>(null);
  const [reason, setReason] = useState("");
  const mutation = useCommentMutation(contentId);
  const owner = user?.id === comment.authorUserId;
  const admin = user?.roles.includes("Admin");
  const active = comment.status === "Active";
  const toggle = (kind: CommentMode["kind"] | null) => {
    mutation.reset();
    if (kind === "edit") {
      setMode({
        kind,
        body: comment.bodyMarkdown ?? "",
        version: comment.version,
      });
    } else {
      setMode(kind ? { kind } : null);
    }
  };
  const displayName =
    comment.authorName ||
    (owner
      ? user?.displayName || "You"
      : `Member ${comment.authorUserId.slice(0, 8)}`);
  const avatarName =
    comment.authorName || (owner ? user?.displayName : undefined);
  return (
    <article
      id={`comment-${comment.id}`}
      tabIndex={-1}
      className={`border-border focus:outline-ring scroll-mt-6 space-y-3 rounded-xl border p-4 focus:outline-2 ${comment.parentCommentId ? "ml-5 border-l-2" : ""}`}
    >
      <header className="text-muted-foreground flex flex-wrap items-center gap-2 text-xs">
        <UserAvatar
          name={avatarName}
          avatarUrl={comment.authorAvatarUrl}
          size="xs"
        />
        <span className="text-foreground font-semibold">
          {displayName}
          {owner && (
            <span className="text-muted-foreground ml-1 text-xs font-normal">
              (You)
            </span>
          )}
        </span>
        <time dateTime={comment.createdAtUtc}>
          {new Date(comment.createdAtUtc).toLocaleString("en-US")}
        </time>
        {comment.updatedAtUtc && <span>Edited</span>}
        {comment.parentCommentId && (
          <a href={`#comment-${comment.parentCommentId}`} className="underline">
            Reply
          </a>
        )}
      </header>
      {comment.status === "Deleted" ? (
        <p className="text-muted-foreground text-sm italic">
          This comment was deleted.
        </p>
      ) : comment.status === "Hidden" && !admin ? (
        <p className="text-muted-foreground text-sm italic">
          This comment is hidden.
        </p>
      ) : (
        <MarkdownViewer content={comment.bodyMarkdown ?? ""} />
      )}
      {admin && comment.status === "Hidden" && (
        <p className="bg-muted rounded p-2 text-sm">
          Hidden: {comment.moderationReason || "No reason provided"}
        </p>
      )}
      <div className="flex flex-wrap gap-2">
        {canWrite && active && !comment.parentCommentId && (
          <Button size="sm" variant="ghost" onClick={() => toggle("reply")}>
            Reply
          </Button>
        )}
        {owner && active && (
          <>
            <Button size="sm" variant="ghost" onClick={() => toggle("edit")}>
              Edit
            </Button>
            <Button size="sm" variant="ghost" onClick={() => toggle("delete")}>
              Delete
            </Button>
          </>
        )}
        {admin && active && (
          <Button size="sm" variant="ghost" onClick={() => toggle("hide")}>
            Hide
          </Button>
        )}
        {admin && comment.status === "Hidden" && (
          <Button
            size="sm"
            variant="outline"
            disabled={mutation.isPending}
            onClick={() =>
              mutation.mutate({
                action: "moderate",
                id: comment.id,
                reason: null,
              })
            }
          >
            Restore
          </Button>
        )}
      </div>
      {(mode?.kind === "edit" || mode?.kind === "reply") && (
        <CommentForm
          key={mode.kind}
          label={mode.kind === "edit" ? "Edit comment" : "Write a reply"}
          initial={mode.kind === "edit" ? mode.body : ""}
          pending={mutation.isPending}
          error={mutation.error}
          cancel={() => toggle(null)}
          submit={async (body) => {
            await mutation.mutateAsync(
              mode.kind === "edit"
                ? {
                    action: "edit",
                    id: comment.id,
                    body,
                    version: mode.version,
                  }
                : { action: "create", body, parentId: comment.id }
            );
            setMode(null);
          }}
        />
      )}
      {mode?.kind === "delete" && (
        <div className="space-y-2">
          <p className="text-sm">
            Delete this comment? Replies will remain visible.
          </p>
          <div className="flex gap-2">
            <Button
              size="sm"
              variant="destructive"
              disabled={mutation.isPending}
              onClick={async () => {
                try {
                  await mutation.mutateAsync({
                    action: "delete",
                    id: comment.id,
                  });
                  setMode(null);
                } catch {}
              }}
            >
              Delete comment
            </Button>
            <Button size="sm" variant="ghost" onClick={() => toggle(null)}>
              Cancel
            </Button>
          </div>
        </div>
      )}
      {mode?.kind === "hide" && (
        <form
          className="space-y-2"
          onSubmit={async (e) => {
            e.preventDefault();
            try {
              await mutation.mutateAsync({
                action: "moderate",
                id: comment.id,
                reason: reason.trim(),
              });
              setMode(null);
            } catch {}
          }}
        >
          <label className="block text-sm">
            Moderation reason
            <textarea
              className="border-input bg-background mt-1 block w-full rounded border p-2"
              value={reason}
              onChange={(e) => setReason(e.target.value)}
              required
              maxLength={2000}
            />
          </label>
          <Button size="sm" disabled={mutation.isPending || !reason.trim()}>
            Hide comment
          </Button>{" "}
          <Button
            type="button"
            size="sm"
            variant="ghost"
            onClick={() => toggle(null)}
          >
            Cancel
          </Button>
        </form>
      )}
      {mode?.kind !== "edit" && mode?.kind !== "reply" && (
        <SocialError error={mutation.error} />
      )}
    </article>
  );
}
export function CommentPanel({
  contentId,
  canWrite,
  targetId,
}: {
  contentId: string;
  canWrite: boolean;
  targetId?: string;
}) {
  const [sort, setSort] = useState<"oldest" | "newest">("oldest");
  const query = useComments(contentId, sort);
  const create = useCommentMutation(contentId);
  useRealtimeGroup("Content", contentId);
  const comments = [
    ...new Map(
      (query.data?.pages.flatMap((p) => p.items) ?? []).map((c) => [c.id, c])
    ).values(),
  ];
  const ids = new Set(comments.map((c) => c.id));
  const ordered = comments
    .filter((c) => !c.parentCommentId || !ids.has(c.parentCommentId))
    .flatMap((root) => [
      root,
      ...comments.filter((c) => c.parentCommentId === root.id),
    ]);
  const focused = useRef<string | undefined>(undefined);
  useEffect(() => {
    if (!targetId || focused.current === targetId) return;
    const element = document.getElementById(`comment-${targetId}`);
    if (element) {
      focused.current = targetId;
      element.focus();
      element.scrollIntoView({ block: "nearest" });
    }
  }, [targetId, query.data]);
  return (
    <section
      className="border-border space-y-4 border-t pt-5"
      aria-label="Comments"
    >
      <div className="flex flex-wrap items-center justify-between gap-2">
        <h3 className="text-lg font-semibold">Comments</h3>
        <label className="text-sm">
          Sort{" "}
          <select
            className="border-input bg-background rounded border p-2"
            value={sort}
            onChange={(e) =>
              setSort(e.target.value === "newest" ? "newest" : "oldest")
            }
          >
            <option value="oldest">Oldest first</option>
            <option value="newest">Newest first</option>
          </select>
        </label>
      </div>
      {canWrite && (
        <CommentForm
          label="Write a comment"
          pending={create.isPending}
          error={create.error}
          submit={(body) => create.mutateAsync({ action: "create", body })}
        />
      )}
      {!canWrite && (
        <p className="text-muted-foreground text-sm">
          Comments are read-only for this article.
        </p>
      )}
      {query.isPending && <p role="status">Loading comments…</p>}
      <SocialError error={query.error} retry={() => void query.refetch()} />
      {!query.isPending && !query.isError && !comments.length && (
        <p className="text-muted-foreground py-6 text-center">
          No comments yet. Start the conversation.
        </p>
      )}
      {ordered.map((comment) => (
        <CommentItem
          key={comment.id}
          comment={comment}
          contentId={contentId}
          canWrite={canWrite}
        />
      ))}
      {targetId && !ids.has(targetId) && !query.isPending && (
        <p className="text-muted-foreground text-sm">
          The linked comment is not in this page. Load more comments to find it;
          it may no longer be available.
        </p>
      )}
      <LoadMore
        available={query.hasNextPage}
        pending={query.isFetchingNextPage}
        onClick={() => void query.fetchNextPage()}
      />
    </section>
  );
}
