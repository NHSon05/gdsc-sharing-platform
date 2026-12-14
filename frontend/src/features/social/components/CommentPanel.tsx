"use client";
import { Textarea } from "@/components/ui/input";
import { Dropdown } from "@/components/ui/dropdown";
import { useEffect, useRef, useState } from "react";
import { Button } from "@/components/ui/button";
import { MarkdownViewer } from "@/features/sharing";
import { useSessionStore } from "@/core/session/session.store";
import { useComments, useCommentMutation } from "../hooks/use-social";
import type { CommentResponse } from "../types/social.types";
import { LoadMore, SocialError } from "./SocialFeedback";
import { useRealtimeGroup } from "../realtime/RealtimeProvider";
import { UserAvatar } from "@/components/ui/user-avatar";
import { Loader2, SendHorizontal } from "lucide-react";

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
  const user = useSessionStore((s) => s.user);
  const [body, setBody] = useState(initial);
  const send = async () => {
    if (!body.trim() || pending) return;
    try {
      await submit(body.trim());
      setBody("");
    } catch {
      /* Keep the draft for retry. */
    }
  };
  return (
    <form
      className="flex items-start gap-2.5"
      onSubmit={(e) => {
        e.preventDefault();
        void send();
      }}
    >
      <UserAvatar
        name={user?.displayName}
        avatarUrl={user?.avatarUrl}
        size="sm"
        className="mt-1 shrink-0"
      />
      <div className="min-w-0 flex-1 space-y-1">
        <div className="focus-within:ring-brand/30 rounded-2xl bg-neutral-100 px-3.5 pt-2.5 pb-1.5 focus-within:ring-2 dark:bg-zinc-800">
          <textarea
            aria-label={label}
            placeholder={
              initial ? label : `Comment as ${user?.displayName ?? "you"}`
            }
            value={body}
            onChange={(e) => setBody(e.target.value)}
            onKeyDown={(e) => {
              // Enter sends, Shift+Enter adds a new line.
              if (
                e.key === "Enter" &&
                !e.shiftKey &&
                !e.nativeEvent.isComposing
              ) {
                e.preventDefault();
                void send();
              }
              if (e.key === "Escape" && cancel) cancel();
            }}
            maxLength={2000}
            required
            rows={1}
            disabled={pending}
            className="field-sizing-content max-h-48 w-full resize-none bg-transparent text-sm text-neutral-900 outline-none placeholder:text-neutral-500 disabled:opacity-50 dark:text-zinc-100 dark:placeholder:text-zinc-400"
          />
          <div className="flex items-center justify-end gap-2">
            {body.length > 1800 && (
              <span className="text-muted-foreground text-xs">
                {body.length}/2,000
              </span>
            )}
            <button
              type="submit"
              aria-label={pending ? "Sending" : "Send comment"}
              disabled={pending || !body.trim()}
              className="text-brand hover:bg-brand/10 rounded-full p-1.5 transition-colors disabled:cursor-not-allowed disabled:text-neutral-400 disabled:hover:bg-transparent dark:disabled:text-zinc-500"
            >
              {pending ? (
                <Loader2 className="size-4 animate-spin" />
              ) : (
                <SendHorizontal className="size-4" />
              )}
            </button>
          </div>
        </div>
        <SocialError error={error} />
        {cancel && (
          <button
            type="button"
            onClick={cancel}
            className="text-muted-foreground hover:text-foreground px-3.5 text-xs"
          >
            Press Esc to cancel
          </button>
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
            <Textarea
              className="mt-1 block"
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
        <Dropdown
          label="Sort comments"
          value={sort}
          onValueChange={(value) =>
            setSort(value === "newest" ? "newest" : "oldest")
          }
          options={[
            { value: "oldest", label: "Oldest first" },
            { value: "newest", label: "Newest first" },
          ]}
          className="w-36"
        />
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
