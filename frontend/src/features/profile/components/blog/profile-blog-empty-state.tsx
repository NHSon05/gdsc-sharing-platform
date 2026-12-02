"use client";

import { BookOpen, Plus } from "lucide-react";
import { Button } from "@/components/ui/button";
import { EmptyState } from "@/components/ui/empty-state";

export interface ProfileBlogEmptyStateProps {
  searchTerm?: string;
  activeFilter?: string;
  onCreateNew?: () => void;
  className?: string;
}

export function ProfileBlogEmptyState({
  searchTerm,
  activeFilter = "ALL",
  onCreateNew,
  className = "",
}: ProfileBlogEmptyStateProps) {
  const isFiltered = Boolean(searchTerm) || activeFilter !== "ALL";

  return (
    <EmptyState
      variant="panel"
      className={className}
      icon={<BookOpen className="size-6" />}
      title={
        searchTerm
          ? "Không tìm thấy bài viết nào phù hợp"
          : activeFilter === "ALL"
            ? "Bạn chưa có bài viết chia sẻ nào"
            : "Không có bài viết nào trong trạng thái này"
      }
      description={
        searchTerm
          ? "Thử thay đổi từ khóa tìm kiếm hoặc chọn bộ lọc trạng thái khác."
          : "Hãy chia sẻ kinh nghiệm, kiến thức công nghệ hoặc bài hướng dẫn với các thành viên trong câu lạc bộ."
      }
      action={
        !isFiltered && onCreateNew ? (
          <Button
            variant="brand"
            size="sm"
            onClick={onCreateNew}
            leftIcon={<Plus aria-hidden="true" />}
          >
            Viết bài chia sẻ đầu tiên
          </Button>
        ) : undefined
      }
    />
  );
}
