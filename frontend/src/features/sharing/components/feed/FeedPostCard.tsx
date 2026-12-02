"use client";

import React, { useEffect, useRef, useState } from "react";
import Link from "next/link";
import { formatDistanceToNow, parseISO } from "date-fns";
import { vi, enUS } from "date-fns/locale";
import { Card } from "@/components/ui/card";
import { Badge } from "@/components/ui/badge";
import { Button } from "@/components/ui/button";
import { StatusBadge } from "../common/StatusBadge";
import { useTranslation } from "@/core/i18n/i18n.context";
import { UserAvatar } from "@/components/ui/user-avatar";
import type { ContentSummary } from "../../types/sharing.types";
import {
  Clock,
  Share2,
  Check,
  Sparkles,
  FileEdit,
  Send,
  ChevronDown,
  ChevronUp,
  Loader2,
} from "lucide-react";
import { useContentBySlugQuery } from "../../hooks/use-content-detail-query";
import { MarkdownViewer } from "../common/MarkdownViewer";
import { ContentDiscussion, useRealtimeGroup } from "@/features/social";

export interface FeedPostCardProps {
  content: ContentSummary;
  className?: string;
  onEdit?: (content: ContentSummary) => void;
  onPublish?: (content: ContentSummary) => void;
  isPublishing?: boolean;
}

export function FeedPostCard({
  content,
  className,
  onEdit,
  onPublish,
  isPublishing = false,
}: FeedPostCardProps) {
  const { t, locale } = useTranslation();
  const [copied, setCopied] = useState(false);
  const [isExpanded, setIsExpanded] = useState(false);
  const [isVisible, setIsVisible] = useState(false);
  const cardRef = useRef<HTMLDivElement>(null);
  const isPublished = content.status === "Published";

  useEffect(() => {
    const card = cardRef.current;
    if (!card || !isPublished || !("IntersectionObserver" in window)) return;

    const observer = new IntersectionObserver(([entry]) => {
      setIsVisible(entry.isIntersecting);
    });
    observer.observe(card);
    return () => observer.disconnect();
  }, [isPublished]);

  useRealtimeGroup("Content", content.id, isPublished && isVisible);

  // Fetch full article content on demand
  const { data: detailData, isLoading: isLoadingDetail } =
    useContentBySlugQuery(content.slug, true);

  const primaryAuthor =
    content.authors.find((a) => a.role === "Owner") ?? content.authors[0];

  const isAuthorAdmin =
    primaryAuthor?.fullName === "System Administrator" ||
    primaryAuthor?.fullName?.toLowerCase().includes("admin");

  const authorRoleBadge = isAuthorAdmin
    ? "Admin"
    : primaryAuthor?.role || "Member";

  let timeAgo = "";
  if (content.publishedAtUtc) {
    try {
      timeAgo = formatDistanceToNow(parseISO(content.publishedAtUtc), {
        addSuffix: true,
        locale: locale === "vi" ? vi : enUS,
      });
    } catch {
      timeAgo = "";
    }
  }

  const handleCopyLink = async (e: React.MouseEvent) => {
    e.preventDefault();
    e.stopPropagation();
    try {
      const url = `${window.location.origin}/sharing/${content.slug}`;
      await navigator.clipboard.writeText(url);
      setCopied(true);
      setTimeout(() => setCopied(false), 2000);
    } catch {
      // ignore
    }
  };

  // Estimate reading time from summary
  const words = content.summary.split(/\s+/).length + 200;
  const readingTime = Math.max(1, Math.ceil(words / 150));

  const bodyMarkdown = detailData?.bodyMarkdown ?? "";
  const displayContent = bodyMarkdown || content.summary;
  const isLongContent =
    displayContent.length > 300 || displayContent.split("\n").length > 6;

  return (
    <Card
      ref={cardRef}
      variant="default"
      className={`group hover:border-brand/40 dark:hover:border-brand/40 relative overflow-hidden rounded-2xl border border-neutral-200/80 bg-white p-6 shadow-2xs transition-all duration-300 hover:shadow-lg dark:border-zinc-800 dark:bg-zinc-900/90 ${className ?? ""}`}
    >
      {/* Top Author & Meta Row */}
      <div className="flex items-center justify-between gap-4 pb-4">
        <div className="flex items-center gap-3">
          <UserAvatar
            name={primaryAuthor?.fullName}
            size="md"
            isAdmin={isAuthorAdmin}
            showAdminBadge={isAuthorAdmin}
          />

          <div className="min-w-0">
            <div className="flex items-center gap-2">
              <span className="truncate text-sm font-bold text-neutral-900 dark:text-zinc-100">
                {primaryAuthor?.fullName || "GDSC Contributor"}
              </span>
              <span className="border-brand-border/40 bg-brand-muted text-brand inline-flex items-center gap-1 rounded-md border px-2 py-0.5 text-[10px] font-semibold">
                <Sparkles className="size-2.5" />
                {authorRoleBadge}
              </span>
            </div>
            <div className="flex items-center gap-2 text-xs text-neutral-500 dark:text-zinc-400">
              {timeAgo && <span>{timeAgo}</span>}
              <span>•</span>
              <span className="flex items-center gap-1">
                <Clock className="size-3 text-neutral-400" />
                {readingTime} {t("sharing.readingTime")}
              </span>
            </div>
          </div>
        </div>

        <div className="flex items-center gap-2">
          {content.status !== "Published" && (
            <StatusBadge status={content.status} />
          )}

          <Button
            variant="ghost"
            size="icon"
            onClick={handleCopyLink}
            aria-label="Copy link"
            className="hover:text-brand size-8 rounded-full text-neutral-400 hover:bg-neutral-100 dark:hover:bg-zinc-800"
          >
            {copied ? (
              <Check className="size-4 text-emerald-600" />
            ) : (
              <Share2 className="size-4" />
            )}
          </Button>
        </div>
      </div>

      {/* Main Post Content */}
      <div className="space-y-3">
        {/* Title */}
        <Link href={`/sharing/${content.slug}`} className="block">
          <h3 className="group-hover:text-brand dark:group-hover:text-brand text-lg font-bold tracking-tight text-neutral-900 transition-colors sm:text-xl dark:text-zinc-100">
            {content.title}
          </h3>
        </Link>

        {/* Article Body Content */}
        {isLoadingDetail && !bodyMarkdown ? (
          <div className="space-y-2 py-2">
            <p className="text-sm leading-relaxed text-neutral-700 dark:text-zinc-300">
              {content.summary}
            </p>
            <div className="flex items-center gap-2 text-xs text-neutral-400">
              <Loader2 className="size-3.5 animate-spin" />
              <span>Đang tải nội dung bài viết...</span>
            </div>
          </div>
        ) : (
          <div className="relative">
            <div
              className={`overflow-hidden transition-all duration-300 ${
                !isExpanded && isLongContent
                  ? "mask-gradient-b max-h-56"
                  : "max-h-none"
              }`}
              style={
                !isExpanded && isLongContent
                  ? {
                      WebkitMaskImage:
                        "linear-gradient(to bottom, black 65%, transparent 100%)",
                      maskImage:
                        "linear-gradient(to bottom, black 65%, transparent 100%)",
                    }
                  : undefined
              }
            >
              <MarkdownViewer content={displayContent} />
            </div>

            {/* View More / View Less Toggle Button */}
            {isLongContent && (
              <div className="pt-2">
                <button
                  type="button"
                  onClick={() => setIsExpanded(!isExpanded)}
                  className="text-brand hover:text-brand-hover inline-flex cursor-pointer items-center gap-1 text-sm font-semibold transition-colors"
                >
                  <span>
                    {isExpanded
                      ? t("sharing.viewLess") || "Thu gọn"
                      : t("sharing.viewMore") || "Xem thêm"}
                  </span>
                  {isExpanded ? (
                    <ChevronUp className="size-4" />
                  ) : (
                    <ChevronDown className="size-4" />
                  )}
                </button>
              </div>
            )}
          </div>
        )}

        {/* Optional Cover Image */}
        {content.coverImageUrl && (
          <Link
            href={`/sharing/${content.slug}`}
            className="block overflow-hidden rounded-xl border border-neutral-100 dark:border-zinc-800"
          >
            <div className="relative aspect-21/9 w-full overflow-hidden bg-neutral-100 sm:aspect-2/1 dark:bg-zinc-800">
              {/* eslint-disable-next-line @next/next/no-img-element */}
              <img
                src={content.coverImageUrl}
                alt={content.title}
                className="size-full object-cover transition-transform duration-500 group-hover:scale-103"
                loading="lazy"
              />
            </div>
          </Link>
        )}
      </div>

      {/* Tags & Action Footer */}
      <div className="mt-5 flex flex-wrap items-center justify-between gap-3 border-t border-neutral-100 pt-4 dark:border-zinc-800/80">
        {/* Left: Like, Comment, Save Interaction Buttons & Tags */}
        <div className="flex flex-wrap items-center gap-3">
          {/* Interaction Bar (Realtime Like, Comments dialog, Save) */}
          <ContentDiscussion content={content} />

          {/* Tags */}
          {content.tags && content.tags.length > 0 && (
            <div className="flex flex-wrap items-center gap-1.5 pl-1">
              {content.tags.map((tag) => (
                <Badge
                  key={tag.id}
                  variant="outline"
                  className="hover:border-brand/40 hover:bg-brand-muted hover:text-brand border-neutral-200 bg-neutral-50/80 text-xs font-medium text-neutral-600 transition-colors dark:border-zinc-800 dark:bg-zinc-800/60 dark:text-zinc-300"
                  style={
                    tag.color
                      ? { borderLeftColor: tag.color, borderLeftWidth: "3px" }
                      : undefined
                  }
                >
                  {tag.name}
                </Badge>
              ))}
            </div>
          )}
        </div>

        {/* Author Actions (Edit, Publish) */}
        <div className="flex flex-wrap items-center gap-2">
          {onEdit && (
            <Button
              variant="outline"
              size="sm"
              onClick={(e) => {
                e.preventDefault();
                e.stopPropagation();
                onEdit(content);
              }}
              className="h-8 text-xs font-semibold"
            >
              <FileEdit className="mr-1.5 size-3.5" />
              <span>{t("sharing.editContent") || "Chỉnh sửa"}</span>
            </Button>
          )}

          {content.status === "Draft" && onPublish && (
            <Button
              variant="brand"
              size="sm"
              loading={isPublishing}
              leftIcon={<Send className="size-3.5" />}
              onClick={(e) => {
                e.preventDefault();
                e.stopPropagation();
                onPublish(content);
              }}
              className="h-8 text-xs font-semibold"
            >
              <span>{t("sharing.sharePost")}</span>
            </Button>
          )}
        </div>
      </div>
    </Card>
  );
}
