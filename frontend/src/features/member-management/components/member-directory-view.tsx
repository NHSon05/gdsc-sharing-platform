"use client";

import { Pagination } from "@/components/ui/pagination";
import { usePathname, useRouter, useSearchParams } from "next/navigation";
import { Users } from "lucide-react";
import { useTranslation } from "@/core/i18n/i18n.context";
import { Dropdown } from "@/components/ui/dropdown";
import { EmptyState } from "@/components/ui/empty-state";
import { LoadingState } from "@/components/ui/loading-state";
import { SocialError } from "@/features/social/components/SocialFeedback";
import {
  useDepartmentsQuery,
  useGenerationsQuery,
  useMemberDirectoryQuery,
} from "../hooks/use-lookup-queries";
import { MemberCard, MemberTreeView } from "./member-tree";
import {
  buildMemberTree,
  parseDirectoryParams,
} from "../utils/member-directory-params";

export function MemberDirectoryView() {
  const { t } = useTranslation();
  const router = useRouter();
  const pathname = usePathname();
  const searchParams = useSearchParams();
  const query = parseDirectoryParams(searchParams);

  const directory = useMemberDirectoryQuery(query);
  const { data: generations = [] } = useGenerationsQuery(true);
  const { data: departments = [] } = useDepartmentsQuery();

  const setParam = (key: string, value?: string | number) => {
    const next = new URLSearchParams(searchParams);
    if (value === undefined || value === "") next.delete(key);
    else next.set(key, String(value));
    if (key !== "page") next.delete("page");
    router.replace(`${pathname}?${next}`, { scroll: false });
  };

  const data = directory.data;
  const totalPages = data
    ? Math.max(1, Math.ceil(data.totalCount / data.pageSize))
    : 1;
  const page = query.page ?? 1;

  return (
    <div className="mx-auto w-full">
      <header className="mb-4 flex flex-wrap items-end justify-between gap-3">
        <div className="min-w-0">
          <h1 className="text-2xl font-bold text-neutral-900 dark:text-white">
            {t("memberDirectory.title")}
          </h1>
        </div>

        {query.memberId ? (
          <button
            type="button"
            className="text-brand cursor-pointer text-sm font-semibold hover:underline"
            onClick={() => setParam("memberId")}
          >
            {t("globalSearch.allMembers")}
          </button>
        ) : (
          <div className="w-full sm:w-56">
            <Dropdown
              label={t("memberDirectory.generation")}
              value={query.generation?.toString() ?? ""}
              onValueChange={(value) => setParam("generation", value)}
              options={[
                { value: "", label: t("memberDirectory.allGenerations") },
                ...generations.map(({ number, name }) => ({
                  value: String(number),
                  label: name,
                })),
              ]}
            />
          </div>
        )}
      </header>

      <SocialError
        error={directory.error}
        retry={() => void directory.refetch()}
      />

      {directory.isPending ? (
        <LoadingState />
      ) : !data || data.items.length === 0 ? (
        !directory.isError && (
          <EmptyState
            variant="panel"
            icon={<Users className="size-6" />}
            title={t("memberDirectory.empty")}
          />
        )
      ) : query.memberId ? (
        <MemberCard member={data.items[0]} highlight />
      ) : (
        <MemberTreeView
          tree={buildMemberTree(
            data.items,
            departments.map((d) => d.slug)
          )}
        />
      )}

      <Pagination
        page={page}
        totalPages={totalPages}
        onPageChange={(next) => setParam("page", next)}
      />
    </div>
  );
}
