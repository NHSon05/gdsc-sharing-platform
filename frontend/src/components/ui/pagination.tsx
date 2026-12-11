"use client";

import type { ReactNode } from "react";
import { ChevronLeft, ChevronRight } from "lucide-react";
import { Button } from "@/components/ui/button";
import { useTranslation } from "@/core/i18n/i18n.context";
import { cn } from "@/lib/utils";

/** Previous / "page / total" / Next controls; renders nothing for a single page. */
export function Pagination({
  page,
  totalPages,
  onPageChange,
  summary,
  className,
}: {
  page: number;
  totalPages: number;
  onPageChange: (page: number) => void;
  /** Optional text on the left, e.g. "Showing 1-15 of 40". */
  summary?: ReactNode;
  className?: string;
}) {
  const { t } = useTranslation();
  if (totalPages <= 1) return null;

  return (
    <nav
      aria-label={t("common.pagination")}
      className={cn(
        "flex flex-wrap items-center gap-3",
        summary ? "justify-between" : "justify-center",
        className
      )}
    >
      {summary && (
        <span className="text-xs text-neutral-500 dark:text-zinc-400">
          {summary}
        </span>
      )}
      <div className="flex items-center gap-2">
        <Button
          variant="outline"
          size="sm"
          disabled={page <= 1}
          onClick={() => onPageChange(page - 1)}
          leftIcon={<ChevronLeft className="size-3.5" />}
          className="h-8 text-xs"
        >
          {t("common.previous")}
        </Button>
        <span className="px-2 text-xs font-semibold text-neutral-700 dark:text-zinc-300">
          {page} / {totalPages}
        </span>
        <Button
          variant="outline"
          size="sm"
          disabled={page >= totalPages}
          onClick={() => onPageChange(page + 1)}
          rightIcon={<ChevronRight className="size-3.5" />}
          className="h-8 text-xs"
        >
          {t("common.next")}
        </Button>
      </div>
    </nav>
  );
}
