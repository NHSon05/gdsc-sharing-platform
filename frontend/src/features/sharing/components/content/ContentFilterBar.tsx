"use client";

import { Dropdown } from "@/components/ui/dropdown";
import { TextField } from "@/components/ui/input";
import React from "react";
import { useTranslation } from "@/core/i18n/i18n.context";
import type { TagResponse } from "../../types/sharing.types";
import { X } from "lucide-react";

interface ContentFilterBarProps {
  search: string;
  onSearchChange: (value: string) => void;
  selectedTagId?: string;
  onTagChange: (tagId: string | undefined) => void;
  tags?: TagResponse[];
  sort: string;
  onSortChange: (sort: "newest" | "oldest" | "title") => void;
  className?: string;
}

export function ContentFilterBar({
  search,
  onSearchChange,
  selectedTagId,
  onTagChange,
  tags = [],
  sort,
  onSortChange,
  className,
}: ContentFilterBarProps) {
  const { t } = useTranslation();

  const hasFilters = Boolean(search.trim() || selectedTagId);

  return (
    <div
      className={`flex flex-col gap-3 sm:flex-row sm:items-center sm:justify-between ${
        className ?? ""
      }`}
    >
      {/* Left: Search input */}
      <TextField
        variant="search"
        sizeVariant="sm"
        value={search}
        onChange={(e) => onSearchChange(e.target.value)}
        onClear={() => onSearchChange("")}
        placeholder={t("sharing.searchPlaceholder")}
        className="flex-1"
      />

      {/* Right: Tag and Sort dropdowns */}
      <div className="flex flex-wrap items-center gap-2">
        <Dropdown
          label={t("sharing.selectTags")}
          value={selectedTagId ?? ""}
          onValueChange={(value) => onTagChange(value || undefined)}
          options={[
            { value: "", label: `${t("sharing.selectTags")} (All)` },
            ...tags.map((tag) => ({ value: tag.id, label: tag.name })),
          ]}
          className="w-44"
        />

        <Dropdown
          label="Sort"
          value={sort}
          onValueChange={(value) =>
            onSortChange(value as "newest" | "oldest" | "title")
          }
          options={[
            { value: "newest", label: "Newest First" },
            { value: "oldest", label: "Oldest First" },
            { value: "title", label: "Title (A-Z)" },
          ]}
          className="w-40"
        />

        {/* Reset button if filters active */}
        {hasFilters && (
          <button
            type="button"
            onClick={() => {
              onSearchChange("");
              onTagChange(undefined);
            }}
            className="border-brand-border/40 bg-brand-muted text-brand hover:bg-brand flex h-10 items-center gap-1 rounded-xl border px-3 text-xs font-semibold transition-colors hover:text-white dark:border-zinc-800"
          >
            <X className="size-3.5" />
            <span>Reset</span>
          </button>
        )}
      </div>
    </div>
  );
}
