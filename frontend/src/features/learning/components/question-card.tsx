"use client";

import React, { useState } from "react";
import {
  Copy,
  Check,
  Bookmark,
  GraduationCap,
  Maximize2,
  ExternalLink,
  ChevronDown,
  ChevronUp,
} from "lucide-react";
import type { InterviewQuestionSummary } from "../types/learning.types";
import { useInterviewQuestionDetailQuery } from "../hooks/use-interview-question-detail-query";
import { QuestionAnswerView } from "./question-answer-view";
import { Button } from "@/components/ui/button";
import { useTranslation } from "@/core/i18n/i18n.context";
import { LoadingState } from "@/components/ui/loading-state";

export interface QuestionCardProps {
  item: InterviewQuestionSummary;
  indexNumber: number;
  onOpenModal: (item: InterviewQuestionSummary, indexNumber: number) => void;
  className?: string;
}

export function QuestionCard({
  item,
  indexNumber,
  onOpenModal,
  className = "",
}: QuestionCardProps) {
  const [copied, setCopied] = useState(false);
  const [bookmarked, setBookmarked] = useState(false);
  const [isExpanded, setIsExpanded] = useState(false);
  const { t } = useTranslation();

  // Fetch details on-demand when expanded
  const { data: detailData, isLoading } = useInterviewQuestionDetailQuery(
    item.id,
    isExpanded
  );

  const handleCopy = (e: React.MouseEvent) => {
    e.stopPropagation();
    navigator.clipboard.writeText(item.question);
    setCopied(true);
    setTimeout(() => setCopied(false), 2000);
  };

  const handleToggleExpand = () => {
    setIsExpanded(!isExpanded);
  };

  const renderLevelBadge = (level: string) => {
    switch (level?.toLowerCase()) {
      case "basic":
        return (
          <span className="rounded-md border border-blue-500/30 bg-blue-50 px-2 py-0.5 text-[10px] font-bold text-blue-600 dark:border-blue-500/30 dark:bg-blue-950/40 dark:text-blue-400">
            {t("learning.basicLevelBadge")}
          </span>
        );
      case "intermediate":
        return (
          <span className="rounded-md border border-amber-500/30 bg-amber-50 px-2 py-0.5 text-[10px] font-bold text-amber-600 dark:border-amber-500/30 dark:bg-amber-950/40 dark:text-amber-400">
            {t("learning.intermediateLevelBadge")}
          </span>
        );
      case "advanced":
        return (
          <span className="rounded-md border border-rose-500/30 bg-rose-50 px-2 py-0.5 text-[10px] font-bold text-rose-600 dark:border-rose-500/30 dark:bg-rose-950/40 dark:text-rose-400">
            {t("learning.advancedLevelBadge")}
          </span>
        );
      default:
        return (
          <span className="rounded-md border border-neutral-200 bg-neutral-100 px-2 py-0.5 text-[10px] font-bold text-neutral-600 dark:border-zinc-700 dark:bg-zinc-800 dark:text-zinc-300">
            {t("learning.basicLevelBadge")}
          </span>
        );
    }
  };

  return (
    <div
      className={`group @container/question rounded-2xl border border-neutral-200/90 bg-white hover:border-neutral-300 motion-safe:transition-colors dark:border-zinc-800/90 dark:bg-[#0C0C0E] dark:hover:border-zinc-700 ${
        isExpanded ? "ring-border ring-1" : ""
      } ${className}`}
    >
      {/* Header Row */}
      <div
        onClick={handleToggleExpand}
        className="flex cursor-pointer flex-col gap-3 p-4 @xl/question:flex-row @xl/question:items-center @xl/question:justify-between @xl/question:gap-6 @xl/question:px-6 @xl/question:py-4.5"
      >
        {/* Left: Index number + Question title + Copy icon */}
        <div className="flex min-w-0 flex-1 items-baseline gap-3.5 @xl/question:items-center">
          <span className="text-muted-foreground shrink-0 font-mono text-sm font-bold">
            #{indexNumber}
          </span>

          <div className="flex min-w-0 flex-1 items-center gap-2">
            <h3 className="text-md text-foreground font-semibold wrap-anywhere group-hover:text-blue-700 motion-safe:transition-colors dark:group-hover:text-blue-400">
              {item.question}
            </h3>

            <Button
              type="button"
              variant="ghost"
              size="icon-sm"
              onClick={handleCopy}
              className="text-muted-foreground size-7"
              title={t("learning.copyQuestion")}
            >
              {copied ? (
                <Check className="size-3.5 text-emerald-600 dark:text-emerald-400" />
              ) : (
                <Copy className="size-3.5" />
              )}
            </Button>
          </div>
        </div>

        {/* Right: Difficulty badge + Action icons matching screenshot */}
        <div className="flex max-w-full shrink-0 flex-wrap items-center justify-end gap-1.5 self-end @xl/question:self-center">
          {/* Level Badge */}
          <div className="mr-1">{renderLevelBadge(item.level)}</div>

          {/* Bookmark Button */}
          <Button
            type="button"
            variant="ghost"
            size="icon-sm"
            onClick={(e) => {
              e.stopPropagation();
              setBookmarked(!bookmarked);
            }}
            title={
              bookmarked ? t("learning.saved") : t("learning.saveQuestion")
            }
            className="text-muted-foreground"
          >
            <Bookmark
              className={`size-3.5 ${
                bookmarked
                  ? "fill-amber-500 text-amber-500 dark:fill-amber-400 dark:text-amber-400"
                  : ""
              }`}
            />
          </Button>

          {/* Practice / Quiz Cap Button */}
          <Button
            type="button"
            variant="ghost"
            size="icon-sm"
            onClick={(e) => {
              e.stopPropagation();
              onOpenModal(item, indexNumber);
            }}
            title={t("learning.practiceQuiz")}
            className="text-muted-foreground"
          >
            <GraduationCap className="size-4" />
          </Button>

          {/* Maximize Dialog Button */}
          <Button
            type="button"
            variant="ghost"
            size="icon-sm"
            onClick={(e) => {
              e.stopPropagation();
              onOpenModal(item, indexNumber);
            }}
            title={t("learning.viewFullscreen")}
            className="text-muted-foreground"
          >
            <Maximize2 className="size-3.5" />
          </Button>

          {/* External Link Button */}
          <Button
            type="button"
            variant="ghost"
            size="icon-sm"
            onClick={(e) => {
              e.stopPropagation();
              onOpenModal(item, indexNumber);
            }}
            title={t("learning.questionDetail")}
            className="text-muted-foreground"
          >
            <ExternalLink className="size-3.5" />
          </Button>

          {/* Expand indicator arrow */}
          <Button
            type="button"
            variant="ghost"
            size="icon-sm"
            aria-expanded={isExpanded}
            aria-label={t("learning.toggleAnswer")}
            className="text-muted-foreground"
            onClick={(event) => {
              event.stopPropagation();
              handleToggleExpand();
            }}
          >
            {isExpanded ? (
              <ChevronUp className="size-4" />
            ) : (
              <ChevronDown className="size-4" />
            )}
          </Button>
        </div>
      </div>

      {/* Accordion Expandable Answer Section */}
      {isExpanded && (
        <div className="border-border bg-muted/60 border-t p-4.5 sm:px-6 sm:py-5">
          {isLoading ? (
            <LoadingState
              className="text-muted-foreground min-h-24 text-xs"
              iconClassName="size-4"
              label={t("learning.loadingAnswer")}
            />
          ) : (
            <QuestionAnswerView answer={detailData?.data?.answer} />
          )}
        </div>
      )}
    </div>
  );
}
