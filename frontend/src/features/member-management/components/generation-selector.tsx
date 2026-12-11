"use client";

import { Dropdown } from "@/components/ui/dropdown";
import React from "react";
import { useGenerationsQuery } from "../hooks/use-lookup-queries";
import { useTranslation } from "@/core/i18n/i18n.context";
import { cn } from "@/lib/utils";

export interface GenerationSelectorProps {
  value: string;
  onChange: (generationId: string) => void;
  includeInactive?: boolean;
  disabled?: boolean;
  className?: string;
}

export function GenerationSelector({
  value,
  onChange,
  includeInactive = false,
  disabled = false,
  className,
}: GenerationSelectorProps) {
  const { t } = useTranslation();
  const { data: generations = [], isLoading } =
    useGenerationsQuery(includeInactive);

  return (
    <div className={cn("relative w-full", className)}>
      <Dropdown
        label={t("memberManagement.selectGen")}
        value={value}
        onValueChange={onChange}
        placeholder={
          isLoading ? "Đang tải nhiệm kỳ..." : t("memberManagement.selectGen")
        }
        options={generations.map((gen) => ({
          value: gen.id,
          label: `${gen.name || `Gen ${gen.number}`}${gen.isActive ? "" : " (Inactive)"}`,
        }))}
        disabled={disabled || isLoading}
      />
    </div>
  );
}
