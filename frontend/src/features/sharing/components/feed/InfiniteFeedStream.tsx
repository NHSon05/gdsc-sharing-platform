"use client";

import React, { useState, useEffect, useRef } from "react";
import { useInfiniteContentsQuery } from "../../hooks/use-contents-query";
import { useTagsQuery } from "../../hooks/use-tags-query";
import { useSchedulesQuery } from "../../hooks/use-schedules-query";
import { useCurrentTime } from "../../hooks/use-schedule-realtime";
import { ScheduleCard } from "../schedule/ScheduleCard";
import { useRouter, useSearchParams } from "next/navigation";
import { FeedPostCard } from "./FeedPostCard";
import { Button } from "@/components/ui/button";
import { EmptyState } from "@/components/ui/empty-state";
import { Card } from "@/components/ui/card";
import { useTranslation } from "@/core/i18n/i18n.context";
import { CheckCircle, BookOpen, RefreshCw } from "lucide-react";
import { LoadingState } from "@/components/ui/loading-state";

interface InfiniteFeedStreamProps {
  className?: string;
}

export function InfiniteFeedStream({ className }: InfiniteFeedStreamProps) {
  const { t } = useTranslation();
  const search = useSearchParams().get("search")?.trim() || undefined;

  const [selectedTagId, setSelectedTagId] = useState<string | undefined>(
    undefined
  );

  // Tags for pill filters
  const { data: tags = [] } = useTagsQuery();

  // Infinite contents query (5 items per batch/page)
  const {
    data,
    isLoading,
    isError,
    error,
    hasNextPage,
    isFetchingNextPage,
    fetchNextPage,
    refetch,
  } = useInfiniteContentsQuery(
    {
      search,
      tagId: selectedTagId,
      sort: "newest",
    },
    { pageSize: 5 }
  );

  const allPosts = data?.pages.flatMap((page) => page.items) ?? [];

  // Sharing/Event posts live in schedules; show upcoming ones at the top of the feed.
  // Rounded to 15 minutes so the query key stays stable between ticks.
  const router = useRouter();
  const now = useCurrentTime(60_000);
  const bucketMs = 15 * 60 * 1000;
  const from = new Date(
    Math.floor(now.getTime() / bucketMs) * bucketMs
  ).toISOString();
  const { data: scheduleData } = useSchedulesQuery(
    { from, pageSize: 20 },
    { refetchInterval: 60_000, enabled: !search }
  );
  const sessions =
    selectedTagId || search
      ? []
      : (scheduleData?.items ?? []).filter(
          ({ status, endsAtUtc }) =>
            (status === "Scheduled" || status === "Ongoing") &&
            Date.parse(endsAtUtc) > now.getTime()
        );

  // Infinite scroll trigger via IntersectionObserver
  const sentinelRef = useRef<HTMLDivElement | null>(null);

  useEffect(() => {
    const sentinel = sentinelRef.current;
    if (!sentinel || !hasNextPage || isFetchingNextPage) return;

    const observer = new IntersectionObserver(
      (entries) => {
        if (entries[0].isIntersecting) {
          fetchNextPage();
        }
      },
      { threshold: 0.1, rootMargin: "250px" }
    );

    observer.observe(sentinel);
    return () => observer.disconnect();
  }, [hasNextPage, isFetchingNextPage, fetchNextPage]);

  return (
    <div className={`space-y-6 ${className ?? ""}`}>
      {/* Feed controls */}
      <div className="space-y-3">
        <div className="flex items-center justify-between gap-3 px-1">
          <h1 className="text-foreground text-sm font-bold">
            {t("sharing.feedTitle")}
          </h1>
          <Button
            variant="ghost"
            size="sm"
            onClick={() => refetch()}
            className="text-muted-foreground h-7 text-xs"
          >
            <RefreshCw aria-hidden="true" className="mr-1 size-3" />
            {t("sharing.refresh")}
          </Button>
        </div>

        {/* Tag Pills Filter */}
        {tags.length > 0 && (
          <div className="flex scrollbar-none items-center gap-1.5 overflow-x-auto pb-1.5">
            <button
              type="button"
              onClick={() => setSelectedTagId(undefined)}
              className={`shrink-0 rounded-full px-3.5 py-1 text-xs font-semibold transition-all ${
                selectedTagId === undefined
                  ? "bg-brand text-white shadow-xs"
                  : "hover:border-brand/40 hover:text-brand dark:hover:border-brand/40 dark:hover:text-brand border border-neutral-200/80 bg-white text-neutral-600 hover:bg-neutral-50 dark:border-zinc-800 dark:bg-zinc-900 dark:text-zinc-400"
              }`}
            >
              {t("sharing.allTags")}
            </button>

            {tags.map((tag) => (
              <button
                key={tag.id}
                type="button"
                onClick={() =>
                  setSelectedTagId(
                    selectedTagId === tag.id ? undefined : tag.id
                  )
                }
                className={`shrink-0 rounded-full px-3.5 py-1 text-xs font-semibold transition-all ${
                  selectedTagId === tag.id
                    ? "bg-brand text-white shadow-xs"
                    : "hover:border-brand/40 hover:text-brand dark:hover:border-brand/40 dark:hover:text-brand border border-neutral-200/80 bg-white text-neutral-600 hover:bg-neutral-50 dark:border-zinc-800 dark:bg-zinc-900 dark:text-zinc-400"
                }`}
                style={
                  tag.color && selectedTagId === tag.id
                    ? { backgroundColor: tag.color }
                    : tag.color
                      ? { borderLeftColor: tag.color, borderLeftWidth: "3px" }
                      : undefined
                }
              >
                {tag.name}
              </button>
            ))}
          </div>
        )}
      </div>

      {/* Feed Stream Content */}
      <div className="space-y-5">
        {/* Loading Initial State */}
        {isLoading && (
          <div className="space-y-4">
            {[1, 2, 3].map((i) => (
              <Card
                key={i}
                variant="default"
                className="animate-pulse space-y-4 rounded-2xl border border-neutral-200/80 p-6 dark:border-zinc-800 dark:bg-zinc-900"
              >
                <div className="flex items-center gap-3">
                  <div className="size-11 rounded-full bg-neutral-200 dark:bg-zinc-800" />
                  <div className="space-y-2">
                    <div className="h-4 w-32 rounded-md bg-neutral-200 dark:bg-zinc-800" />
                    <div className="h-3 w-20 rounded-md bg-neutral-200 dark:bg-zinc-800" />
                  </div>
                </div>
                <div className="space-y-2">
                  <div className="h-5 w-3/4 rounded-md bg-neutral-200 dark:bg-zinc-800" />
                  <div className="h-4 w-full rounded-md bg-neutral-200 dark:bg-zinc-800" />
                  <div className="h-4 w-2/3 rounded-md bg-neutral-200 dark:bg-zinc-800" />
                </div>
              </Card>
            ))}
          </div>
        )}

        {/* Error State */}
        {isError && (
          <Card
            variant="default"
            className="rounded-2xl border border-rose-200 bg-rose-50/50 p-6 text-center dark:border-rose-900/60 dark:bg-rose-950/30"
          >
            <p className="text-sm font-semibold text-rose-700 dark:text-rose-300">
              {error?.message || "Failed to load feed articles."}
            </p>
            <Button
              variant="brand"
              size="sm"
              onClick={() => refetch()}
              className="mt-3 font-semibold"
            >
              {t("sharing.refresh")}
            </Button>
          </Card>
        )}

        {/* Empty State */}
        {!isLoading &&
          !isError &&
          allPosts.length === 0 &&
          sessions.length === 0 && (
            <EmptyState
              className="border-border bg-card rounded-2xl border border-dashed p-10"
              title={t("sharing.emptyContents")}
              description={t("sharing.emptyContentsDesc")}
              icon={<BookOpen className="size-6" />}
            />
          )}

        {sessions.map((schedule) => (
          <ScheduleCard
            key={schedule.id}
            schedule={schedule}
            layout="horizontal"
            onClick={() => router.push(`/schedule?id=${schedule.id}`)}
          />
        ))}

        {/* List of Feed Post Cards */}
        {allPosts.map((post) => (
          <FeedPostCard key={post.id} content={post} />
        ))}

        {/* Infinite Scroll Sentinel */}
        <div ref={sentinelRef} className="h-1 w-full" />

        {/* Fetching Next Page Loader */}
        {isFetchingNextPage && (
          <LoadingState
            className="min-h-0 gap-2.5 py-6 text-xs font-semibold text-neutral-600 dark:text-zinc-400"
            iconClassName="size-5"
            label={t("sharing.loadingMore")}
          />
        )}

        {/* All Caught Up Indicator */}
        {!isLoading && !hasNextPage && allPosts.length > 0 && (
          <div className="flex flex-col items-center justify-center gap-2 py-8 text-center">
            <div className="flex size-9 items-center justify-center rounded-full bg-emerald-100 text-emerald-600 dark:bg-emerald-950/60 dark:text-emerald-400">
              <CheckCircle className="size-5" />
            </div>
            <p className="text-xs font-semibold text-neutral-600 dark:text-zinc-400">
              {t("sharing.allCaughtUp")}
            </p>
          </div>
        )}
      </div>
    </div>
  );
}
