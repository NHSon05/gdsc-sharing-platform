"use client";

import { Search, RotateCcw } from "lucide-react";
import { Button } from "@/components/ui/button";
import { EmptyState } from "@/components/ui/empty-state";
import { useTranslation } from "@/core/i18n/i18n.context";

export interface LearningEmptyStateProps {
  searchTerm?: string;
  onReset: () => void;
  className?: string;
}

export function LearningEmptyState({
  searchTerm,
  onReset,
  className = "",
}: LearningEmptyStateProps) {
  const { t } = useTranslation();

  return (
    <EmptyState
      variant="panel"
      className={className}
      icon={<Search className="size-6" />}
      title={
        searchTerm
          ? t("learning.notFoundTitle").replace("{search}", searchTerm)
          : t("learning.emptyCategoryTitle")
      }
      description={t("learning.emptyDescription")}
      action={
        <Button
          variant="outline"
          size="sm"
          onClick={onReset}
          leftIcon={<RotateCcw aria-hidden="true" />}
        >
          {t("learning.viewAllQuestions")}
        </Button>
      }
    />
  );
}
