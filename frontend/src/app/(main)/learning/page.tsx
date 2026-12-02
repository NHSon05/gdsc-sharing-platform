"use client";

import React, { Suspense, useEffect, useState } from "react";
import { useSearchParams } from "next/navigation";
import {
  LearningSubNav,
  LearningSidebar,
  QuestionCard,
  QuestionDetailModal,
  LearningSkeleton,
  LearningEmptyState,
  useInterviewQuestionsQuery,
  type InterviewQuestionSummary,
} from "@/features/learning";
import { Button } from "@/components/ui/button";
import { AlertCircle, ChevronLeft, ChevronRight } from "lucide-react";
import { useTranslation } from "@/core/i18n/i18n.context";

type LearningFilters = {
  search: string;
  department?: string;
  topic?: string;
  page: number;
  pageSize: number;
};

const defaultFilters: LearningFilters = { search: "", page: 1, pageSize: 100 };
const filterParams = ["search", "department", "topic", "page", "pageSize"];

function LearningPageContent() {
  const searchParams = useSearchParams();
  const { t } = useTranslation();
  const [filters, setFilters] = useState<LearningFilters>(() => ({
    search: searchParams.get("search") ?? defaultFilters.search,
    department: searchParams.get("department") || undefined,
    topic: searchParams.get("topic") || undefined,
    page: Math.min(
      1_000_000,
      Math.max(
        1,
        Number.parseInt(searchParams.get("page") ?? "", 10) ||
          defaultFilters.page
      )
    ),
    pageSize: Math.min(
      100,
      Math.max(
        1,
        Number.parseInt(searchParams.get("pageSize") ?? "", 10) ||
          defaultFilters.pageSize
      )
    ),
  }));
  const {
    search: currentSearch,
    department: currentDepartment,
    topic: currentTopic,
    page: currentPage,
    pageSize,
  } = filters;

  // Keep the selection from an old link while clearing its filters from the address.
  useEffect(() => {
    const url = new URL(window.location.href);
    if (!filterParams.some((key) => url.searchParams.has(key))) return;
    for (const key of filterParams) url.searchParams.delete(key);
    window.history.replaceState(null, "", url);
  }, []);

  const [activeCategoryLabel, setActiveCategoryLabel] = useState<string | null>(
    null
  );

  // Modal Detail State
  const [modalState, setModalState] = useState<{
    open: boolean;
    item: InterviewQuestionSummary | null;
    indexNumber?: number;
  }>({
    open: false,
    item: null,
  });

  // Query total count of all questions in database from API (no filter)
  const { data: overallData } = useInterviewQuestionsQuery({
    page: 1,
    pageSize: 1,
  });

  // Query interview questions for active filters
  const { data, isLoading, isError, error, refetch } =
    useInterviewQuestionsQuery({
      page: currentPage,
      pageSize,
      search: currentSearch.trim() || undefined,
      department: currentDepartment,
      topic: currentTopic,
    });

  const handleSearchChange = (search: string) => {
    setFilters((previous) => ({ ...previous, search, page: 1 }));
  };

  const handleSelectCategory = (cat: {
    department?: string;
    topic?: string;
    label: string;
  }) => {
    setActiveCategoryLabel(cat.label);
    setFilters((previous) => ({
      ...previous,
      department: cat.department,
      topic: cat.topic,
      page: 1,
    }));
  };

  const handleResetFilters = () => {
    setActiveCategoryLabel(null);
    setFilters(defaultFilters);
  };

  const handleOpenModal = (
    item: InterviewQuestionSummary,
    indexNumber: number
  ) => {
    setModalState({ open: true, item, indexNumber });
  };

  const items = data?.items || [];
  const total = data?.total ?? 0;
  const totalPages = Math.max(1, Math.ceil(total / pageSize));

  // Determine active category id for sidebar
  const activeCategoryId = currentTopic
    ? `topic-${currentTopic}`
    : currentDepartment
      ? `dept-${currentDepartment}`
      : "all";

  const displayCategoryTitle =
    activeCategoryLabel || t("learning.allCategories");
  const countText =
    total > 0
      ? t("learning.totalQuestions")
          .replace(
            "{range}",
            `${(currentPage - 1) * pageSize + 1} - ${Math.min(currentPage * pageSize, total)}`
          )
          .replace("{total}", String(total))
      : t("learning.totalQuestionsEmpty");

  return (
    <div className="border-border @container/learning flex min-h-[calc(100dvh-4rem)] flex-col rounded-2xl border bg-neutral-50/50 dark:bg-[#070709]">
      {/* Top Sub-Navigation with Search Bar */}
      <LearningSubNav
        searchTerm={currentSearch}
        onSearchChange={handleSearchChange}
      />

      {/* Main Content Area: Split Sidebar + Question Feed */}
      <div className="grid w-full flex-1 grid-cols-1 @min-[31rem]/learning:grid-cols-[auto_minmax(0,1fr)]">
        {/* Left Categories Sidebar */}
        <LearningSidebar
          activeCategory={activeCategoryId}
          onSelectCategory={handleSelectCategory}
          totalCount={overallData?.total}
          activeCategoryCount={data?.total}
        />

        {/* Right Questions Feed */}
        <section
          aria-labelledby="learning-heading"
          className="min-w-0 p-4 sm:p-6 lg:p-8"
        >
          {/* Header row: Category Title & Count */}
          <div className="border-border mb-6 flex flex-wrap items-center justify-between gap-3 border-b pb-4">
            <div>
              <h1
                id="learning-heading"
                className="text-foreground text-lg font-bold tracking-tight"
              >
                {displayCategoryTitle}
              </h1>
              <p className="text-md text-muted-foreground">{countText}</p>
            </div>

            {/* Level indicator note */}
            <div className="text-muted-foreground flex flex-wrap items-center gap-3 text-sm">
              <span className="inline-block size-2 rounded-full bg-blue-500" />
              <span>{t("learning.basicLevel")}</span>
              <span className="inline-block size-2 rounded-full bg-amber-500" />
              <span>{t("learning.intermediateLevel")}</span>
              <span className="inline-block size-2 rounded-full bg-rose-500" />
              <span>{t("learning.advancedLevel")}</span>
            </div>
          </div>

          {/* Question List */}
          {isLoading ? (
            <LearningSkeleton />
          ) : isError ? (
            <div className="border-border flex min-h-64 flex-col items-center justify-center rounded-3xl border bg-white p-8 text-center dark:bg-[#0C0C0E]">
              <AlertCircle className="size-8 text-rose-500" />
              <p className="mt-2 text-sm font-bold text-neutral-900 dark:text-zinc-200">
                {t("learning.loadFailed")}
              </p>
              <p className="mt-1 text-xs text-neutral-500 dark:text-zinc-400">
                {error?.message || t("learning.loadFailedDesc")}
              </p>
              <Button
                variant="brand"
                size="sm"
                onClick={() => refetch()}
                className="mt-4"
              >
                {t("learning.retry")}
              </Button>
            </div>
          ) : items.length === 0 ? (
            <LearningEmptyState
              searchTerm={currentSearch}
              onReset={handleResetFilters}
            />
          ) : (
            <div className="space-y-3">
              {items.map((item, index) => {
                const questionNumber = (currentPage - 1) * pageSize + index + 1;
                return (
                  <QuestionCard
                    key={item.id}
                    item={item}
                    indexNumber={questionNumber}
                    onOpenModal={handleOpenModal}
                  />
                );
              })}

              {/* Pagination Controls */}
              {totalPages > 1 && (
                <div className="border-border mt-8 flex items-center justify-between border-t pt-4">
                  <span className="text-xs text-neutral-500 dark:text-zinc-400">
                    {t("learning.pageIndicator")
                      .replace("{page}", String(currentPage))
                      .replace("{totalPages}", String(totalPages))}
                  </span>

                  <div className="flex items-center gap-2">
                    <Button
                      variant="outline"
                      size="sm"
                      disabled={currentPage <= 1}
                      onClick={() =>
                        setFilters((previous) => ({
                          ...previous,
                          page: previous.page - 1,
                        }))
                      }
                      className="h-8 text-xs font-semibold"
                    >
                      <ChevronLeft className="mr-1 size-3.5" />
                      <span>{t("learning.previous")}</span>
                    </Button>

                    <Button
                      variant="outline"
                      size="sm"
                      disabled={currentPage >= totalPages}
                      onClick={() =>
                        setFilters((previous) => ({
                          ...previous,
                          page: previous.page + 1,
                        }))
                      }
                      className="h-8 text-xs font-semibold"
                    >
                      <span>{t("learning.next")}</span>
                      <ChevronRight className="ml-1 size-3.5" />
                    </Button>
                  </div>
                </div>
              )}
            </div>
          )}
        </section>
      </div>

      {/* Question Detail Modal */}
      <QuestionDetailModal
        questionId={modalState.item?.id || null}
        questionTitle={modalState.item?.question}
        level={modalState.item?.level}
        indexNumber={modalState.indexNumber}
        open={modalState.open}
        onOpenChange={(open) => setModalState((prev) => ({ ...prev, open }))}
      />
    </div>
  );
}

export default function LearningPage() {
  return (
    <Suspense
      fallback={
        <div className="mx-auto p-8">
          <LearningSkeleton />
        </div>
      }
    >
      <LearningPageContent />
    </Suspense>
  );
}
