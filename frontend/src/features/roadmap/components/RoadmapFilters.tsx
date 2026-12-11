"use client";

import { TextField } from "@/components/ui/input";
import React from "react";

interface RoadmapFiltersProps {
  search: string;
  onSearchChange: (val: string) => void;
}

export function RoadmapFilters({
  search,
  onSearchChange,
}: RoadmapFiltersProps) {
  return (
    <TextField
      variant="search"
      sizeVariant="sm"
      value={search}
      onChange={(e) => onSearchChange(e.target.value)}
      onClear={() => onSearchChange("")}
      placeholder="Search roadmaps by title..."
      className="max-w-md"
    />
  );
}
