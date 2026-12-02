"use client";

import React from "react";
import Link from "next/link";
import { Search, ChevronDown } from "lucide-react";
import { TextField } from "@/components/ui/input";
import { useTranslation } from "@/core/i18n/i18n.context";

export interface LearningSubNavProps {
  searchTerm: string;
  onSearchChange: (value: string) => void;
  className?: string;
}

export function LearningSubNav({
  searchTerm,
  onSearchChange,
  className = "",
}: LearningSubNavProps) {
  const { t } = useTranslation();

  return (
    <header
      className={`border-border rounded-t-2xl border-b bg-white/95 backdrop-blur-md dark:bg-[#0C0C0E]/95 ${className}`}
    >
      <div className="mx-auto flex flex-col gap-3 px-4 py-2.5 sm:flex-row sm:items-center sm:justify-between sm:px-6 lg:px-8">
        {/* Navigation links matching screenshot */}
        <nav className="text-md flex flex-wrap items-center gap-x-4 gap-y-2 font-semibold sm:gap-x-6">
          <Link
            href="/"
            className="text-muted-foreground hover:text-foreground motion-safe:transition-colors"
          >
            {t("learning.home")}
          </Link>

          {/* Active "Luyện tập" dropdown */}
          <div className="border-brand relative flex items-center gap-1 border-b-2 pb-0.5 font-bold text-blue-700 dark:text-blue-400">
            <span>{t("learning.practice")}</span>
            <ChevronDown className="size-4" />
          </div>

          <div className="text-muted-foreground hover:text-foreground flex items-center gap-1.5 motion-safe:transition-colors">
            <span>{t("learning.quiz")}</span>
            <span className="py-0.2 rounded-full bg-blue-100 px-1.5 text-[9px] font-bold text-blue-600 dark:bg-blue-950/80 dark:text-blue-400">
              {t("learning.isNew")}
            </span>
          </div>

          <Link
            href="#interview-review"
            className="text-muted-foreground hover:text-foreground hidden motion-safe:transition-colors lg:inline-block"
          >
            {t("learning.interviewReviews")}
          </Link>

          <Link
            href="#community"
            className="text-muted-foreground hover:text-foreground hidden motion-safe:transition-colors lg:inline-block"
          >
            {t("learning.community")}
          </Link>
        </nav>

        <TextField
          type="search"
          value={searchTerm}
          onChange={(event) => onSearchChange(event.target.value)}
          placeholder={t("learning.searchPlaceholder")}
          aria-label={t("learning.searchPlaceholder")}
          startIcon={<Search aria-hidden="true" className="size-4" />}
          clearable
          onClear={() => onSearchChange("")}
          className="w-full sm:w-64 lg:w-80"
        />
      </div>
    </header>
  );
}
