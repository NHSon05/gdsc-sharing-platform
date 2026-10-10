"use client";

import React, { useEffect, useState } from "react";
import { Dialog } from "@base-ui/react/dialog";
import { Bookmark, Heart, MessageCircle, X, Loader2 } from "lucide-react";
import { useIsMutating } from "@tanstack/react-query";
import { Button } from "@/components/ui/button";
import {
  MarkdownViewer,
  ResourceList,
  useContentBySlugQuery,
  type ContentSummary,
} from "@/features/sharing";
import { useTranslation } from "@/core/i18n/i18n.context";
import { useInteraction } from "../hooks/use-social";
import { socialKeys } from "../queries/social.keys";
import { CommentPanel } from "./CommentPanel";
import { SocialError } from "./SocialFeedback";
import { useRealtimeGroup } from "../realtime/RealtimeProvider";

function DiscussionBody({
  content,
  targetId,
}: {
  content: ContentSummary;
  targetId?: string;
}) {
  const detail = useContentBySlugQuery(content.slug);
  return (
    <div className="space-y-6">
      <p className="text-sm text-neutral-600 dark:text-zinc-400">
        {content.summary}
      </p>

      {detail.isPending && (
        <div className="flex items-center gap-2 py-4 text-xs text-neutral-400">
          <Loader2 className="text-brand size-4 animate-spin" />
          <span>Loading article…</span>
        </div>
      )}

      <SocialError error={detail.error} retry={() => void detail.refetch()} />

      {detail.data && (
        <>
          <div className="rounded-xl border border-neutral-100 bg-neutral-50/50 p-4 dark:border-zinc-800 dark:bg-zinc-800/40">
            <MarkdownViewer content={detail.data.bodyMarkdown} />
          </div>

          <ResourceList resources={detail.data.resources} />

          <CommentPanel
            contentId={content.id}
            canWrite={detail.data.content.status === "Published"}
            targetId={targetId}
          />
        </>
      )}
    </div>
  );
}

export function ContentDiscussion({
  content,
  followHash = false,
}: {
  content: ContentSummary;
  followHash?: boolean;
}) {
  const { t } = useTranslation();
  const [open, setOpen] = useState(false);
  const [targetId, setTargetId] = useState<string>();

  const like = useInteraction(content.id, "like");
  const save = useInteraction(content.id, "save");
  const liking =
    useIsMutating({ mutationKey: socialKeys.interaction(content.id, "like") }) >
    0;
  const saving =
    useIsMutating({ mutationKey: socialKeys.interaction(content.id, "save") }) >
    0;

  // Only join the realtime group when the user actually opens the comments dialog!
  useRealtimeGroup("Content", content.id, open);

  useEffect(() => {
    if (!followHash) return;
    const follow = () => {
      const id = window.location.hash.match(/^#comment-([0-9a-f-]{36})$/i)?.[1];
      if (id) {
        setTargetId(id);
        setOpen(true);
      }
    };
    const timer = setTimeout(follow, 0);
    window.addEventListener("hashchange", follow);
    return () => {
      clearTimeout(timer);
      window.removeEventListener("hashchange", follow);
    };
  }, [followHash]);

  const isLiked = content.isLikedByCurrentUser;
  const isSaved = content.isSavedByCurrentUser;
  const likeCount = content.likeCount ?? 0;
  const commentCount = content.commentCount ?? 0;

  return (
    <div className="space-y-1.5">
      <div className="flex flex-wrap items-center gap-1.5 text-neutral-500 dark:text-zinc-400">
        {/* Like Button */}
        <button
          type="button"
          disabled={liking || content.status !== "Published"}
          aria-pressed={isLiked}
          onClick={(e) => {
            e.preventDefault();
            e.stopPropagation();
            like.mutate(!isLiked);
          }}
          className={`flex cursor-pointer items-center gap-1.5 rounded-lg px-2.5 py-1.5 text-xs font-medium transition-colors ${
            isLiked
              ? "bg-rose-50 text-rose-600 dark:bg-rose-950/30 dark:text-rose-400"
              : "hover:bg-neutral-100 hover:text-neutral-900 dark:hover:bg-zinc-800 dark:hover:text-zinc-200"
          } ${liking ? "opacity-60" : ""}`}
          title={isLiked ? "Unlike" : t("sharing.like") || "Like"}
        >
          {liking ? (
            <Loader2 className="size-4 animate-spin text-rose-500" />
          ) : (
            <Heart
              className={`size-4 ${
                isLiked ? "fill-rose-500 text-rose-500" : ""
              }`}
            />
          )}
          <span>{likeCount > 0 ? likeCount : t("sharing.like") || "Like"}</span>
        </button>

        {/* Comment Dialog Trigger */}
        <Dialog.Root open={open} onOpenChange={setOpen}>
          <Dialog.Trigger
            render={
              <button
                type="button"
                onClick={(e) => {
                  e.stopPropagation();
                }}
                className="flex cursor-pointer items-center gap-1.5 rounded-lg px-2.5 py-1.5 text-xs font-medium text-neutral-500 transition-colors hover:bg-neutral-100 hover:text-neutral-900 dark:text-zinc-400 dark:hover:bg-zinc-800 dark:hover:text-zinc-200"
                title={t("sharing.comment") || "Comment"}
              />
            }
          >
            <MessageCircle className="size-4" />
            <span>
              {commentCount > 0
                ? commentCount
                : t("sharing.comment") || "Comment"}
            </span>
          </Dialog.Trigger>

          <Dialog.Portal>
            <Dialog.Backdrop className="fixed inset-0 z-60 bg-black/50 backdrop-blur-xs transition-opacity" />
            <Dialog.Popup className="fixed top-1/2 left-1/2 z-70 max-h-[90dvh] w-[min(50rem,calc(100%-2rem))] -translate-x-1/2 -translate-y-1/2 overflow-y-auto rounded-2xl border border-neutral-200/80 bg-white p-5 shadow-2xl sm:p-7 dark:border-zinc-800 dark:bg-zinc-900">
              <div className="mb-4 flex items-start justify-between gap-4 border-b border-neutral-100 pb-3 dark:border-zinc-800">
                <Dialog.Title className="text-xl font-bold tracking-tight text-neutral-900 dark:text-white">
                  {content.title}
                </Dialog.Title>
                <Dialog.Close
                  render={
                    <Button
                      size="icon"
                      variant="ghost"
                      aria-label="Close comments"
                      className="size-8 rounded-lg"
                    />
                  }
                >
                  <X className="size-4" />
                </Dialog.Close>
              </div>

              <Dialog.Description className="sr-only">
                Article discussion, comments, and replies.
              </Dialog.Description>

              {open && <DiscussionBody content={content} targetId={targetId} />}
            </Dialog.Popup>
          </Dialog.Portal>
        </Dialog.Root>

        {/* Save Button */}
        <button
          type="button"
          disabled={saving || (content.status !== "Published" && !isSaved)}
          aria-pressed={isSaved}
          onClick={(e) => {
            e.preventDefault();
            e.stopPropagation();
            save.mutate(!isSaved);
          }}
          className={`flex cursor-pointer items-center gap-1.5 rounded-lg px-2.5 py-1.5 text-xs font-medium transition-colors ${
            isSaved
              ? "bg-amber-50 text-amber-600 dark:bg-amber-950/30 dark:text-amber-400"
              : "hover:bg-neutral-100 hover:text-neutral-900 dark:hover:bg-zinc-800 dark:hover:text-zinc-200"
          } ${saving ? "opacity-60" : ""}`}
          title={
            isSaved
              ? t("sharing.saved") || "Saved"
              : t("sharing.save") || "Save"
          }
        >
          {saving ? (
            <Loader2 className="size-4 animate-spin text-amber-500" />
          ) : (
            <Bookmark
              className={`size-4 ${
                isSaved ? "fill-amber-500 text-amber-500" : ""
              }`}
            />
          )}
          <span>
            {isSaved
              ? t("sharing.saved") || "Saved"
              : t("sharing.save") || "Save"}
          </span>
        </button>
      </div>

      <SocialError error={like.error || save.error} />
    </div>
  );
}
