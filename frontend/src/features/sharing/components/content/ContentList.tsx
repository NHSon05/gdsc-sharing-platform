"use client";

import { Pagination } from "@/components/ui/pagination";
import React from "react";
import { EmptyState } from "@/components/ui/empty-state";
import { ContentCard } from "./ContentCard";
import type { ContentSummary } from "../../types/sharing.types";
import { useTranslation } from "@/core/i18n/i18n.context";
import { BookOpen } from "lucide-react";

interface ContentListProps {
  items?: ContentSummary[];
  isLoading?: boolean;
  totalCount?: number;
  page?: number;
  pageSize?: number;
  onPageChange?: (newPage: number) => void;
  showStatus?: boolean;
  emptyTitle?: string;
  emptyDescription?: string;
  className?: string;
}

function ContentCardSkeleton() {
  return (
    <div className="flex animate-pulse flex-col overflow-hidden rounded-2xl border border-neutral-200 bg-white p-0 dark:border-zinc-800 dark:bg-zinc-900/60">
      <div className="aspect-16/9 w-full bg-neutral-200 dark:bg-zinc-800" />
      <div className="flex flex-1 flex-col space-y-3 p-5">
        <div className="flex gap-2">
          <div className="h-5 w-16 rounded bg-neutral-200 dark:bg-zinc-800" />
          <div className="h-5 w-20 rounded bg-neutral-200 dark:bg-zinc-800" />
        </div>
        <div className="h-6 w-3/4 rounded bg-neutral-200 dark:bg-zinc-800" />
        <div className="h-4 w-full rounded bg-neutral-100 dark:bg-zinc-800/60" />
        <div className="h-4 w-2/3 rounded bg-neutral-100 dark:bg-zinc-800/60" />
        <div className="mt-auto flex justify-between border-t border-neutral-100 pt-4 dark:border-zinc-800">
          <div className="h-4 w-24 rounded bg-neutral-200 dark:bg-zinc-800" />
          <div className="h-4 w-16 rounded bg-neutral-200 dark:bg-zinc-800" />
        </div>
      </div>
    </div>
  );
}

export function ContentList({
  items = [],
  isLoading = false,
  totalCount = 0,
  page = 1,
  pageSize = 20,
  onPageChange,
  showStatus = false,
  emptyTitle,
  emptyDescription,
  className,
}: ContentListProps) {
  const { t } = useTranslation();

  if (isLoading) {
    return (
      <div
        className={`grid grid-cols-1 gap-6 sm:grid-cols-2 lg:grid-cols-3 ${className ?? ""}`}
      >
        {Array.from({ length: 6 }).map((_, i) => (
          <ContentCardSkeleton key={i} />
        ))}
      </div>
    );
  }

  if (items.length === 0) {
    return (
      <EmptyState
        className="border-border bg-card min-h-80 justify-center rounded-2xl border border-dashed p-8"
        title={emptyTitle || t("sharing.emptyContents")}
        description={emptyDescription || t("sharing.emptyContentsDesc")}
        icon={<BookOpen className="size-6" />}
      />
    );
  }

  const totalPages = Math.ceil(totalCount / pageSize);

  return (
    <div className="space-y-8">
      <div
        className={`grid grid-cols-1 gap-6 sm:grid-cols-2 lg:grid-cols-3 ${className ?? ""}`}
      >
        {items.map((item) => (
          <ContentCard
            key={item.id}
            content={item}
            showStatus={showStatus}
            href={`/sharing/${item.slug}`}
          />
        ))}
      </div>

      {onPageChange && (
        <Pagination
          page={page}
          totalPages={totalPages}
          onPageChange={onPageChange}
          className="pt-4"
        />
      )}
    </div>
  );
}
