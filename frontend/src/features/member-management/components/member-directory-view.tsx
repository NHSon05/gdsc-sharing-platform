"use client";

import { usePathname, useRouter, useSearchParams } from "next/navigation";
import { ChevronLeft, ChevronRight, Users } from "lucide-react";
import { useTranslation } from "@/core/i18n/i18n.context";
import { Button } from "@/components/ui/button";
import { Badge } from "@/components/ui/badge";
import { Dropdown } from "@/components/ui/dropdown";
import { EmptyState } from "@/components/ui/empty-state";
import { LoadingState } from "@/components/ui/loading-state";
import { UserAvatar } from "@/components/ui/user-avatar";
import { SocialError } from "@/features/social/components/SocialFeedback";
import {
  useDepartmentsQuery,
  useGenerationsQuery,
  useMemberDirectoryQuery,
} from "../hooks/use-lookup-queries";
import { memberDirectoryRoles } from "../types/member-management.types";
import {
  groupByDepartment,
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
      <header>
        <h1 className="text-2xl font-bold text-neutral-900 dark:text-white">
          {t("memberDirectory.title")}
        </h1>
        <p className="mt-1 text-sm text-neutral-500 dark:text-zinc-400">
          {t("memberDirectory.subtitle")}
        </p>
      </header>

      <div className="grid grid-cols-2 gap-2 sm:max-w-lg sm:grid-cols-3">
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
        <Dropdown
          label={t("memberDirectory.department")}
          value={query.department ?? ""}
          onValueChange={(value) => setParam("department", value)}
          options={[
            { value: "", label: t("memberDirectory.allDepartments") },
            ...departments.map(({ slug, name }) => ({
              value: slug,
              label: name,
            })),
          ]}
        />
        <Dropdown
          label={t("memberDirectory.role")}
          value={query.role ?? ""}
          onValueChange={(value) => setParam("role", value)}
          options={[
            { value: "", label: t("memberDirectory.allRoles") },
            ...memberDirectoryRoles.map((role) => ({
              value: role,
              label: t(`memberDirectory.roles.${role}`),
            })),
          ]}
        />
      </div>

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
      ) : (
        <div className="space-y-8">
          {groupByDepartment(
            data.items,
            departments.map((d) => d.slug)
          ).map((section) => (
            <section
              key={section.slug}
              aria-labelledby={`dept-${section.slug}`}
            >
              <h2
                id={`dept-${section.slug}`}
                className="mb-3 flex items-center gap-2 text-base font-bold text-neutral-900 dark:text-white"
              >
                {section.name}
                <span className="rounded-full bg-neutral-100 px-2 py-0.5 text-xs font-semibold text-neutral-500 dark:bg-zinc-800 dark:text-zinc-400">
                  {section.members.length}
                </span>
              </h2>
              <ul className="grid grid-cols-1 gap-3 sm:grid-cols-2 lg:grid-cols-3">
                {section.members.map((member) => (
                  <li
                    key={member.id}
                    className="flex gap-3 rounded-2xl border border-neutral-200 bg-white p-4 dark:border-zinc-800 dark:bg-zinc-900"
                  >
                    <UserAvatar
                      name={member.displayName}
                      avatarUrl={member.avatarUrl}
                      isAdmin={false}
                    />
                    <div className="min-w-0 flex-1 space-y-1.5">
                      <p className="truncate text-sm font-semibold text-neutral-900 dark:text-white">
                        {member.displayName}
                      </p>
                      {member.memberships.map((m) => (
                        <div
                          key={m.generation.id}
                          className="flex flex-wrap items-center gap-1"
                        >
                          <span className="text-xs font-semibold text-neutral-500 dark:text-zinc-400">
                            {m.generation.name}
                          </span>
                          {m.positions.map((p) => (
                            <Badge
                              key={`${p.department.id}-${p.role}`}
                              variant="secondary"
                              className="py-0 text-[11px]"
                            >
                              {t(`memberDirectory.roles.${p.role}`)} ·{" "}
                              {p.department.name}
                            </Badge>
                          ))}
                        </div>
                      ))}
                    </div>
                  </li>
                ))}
              </ul>
            </section>
          ))}
        </div>
      )}

      {data && data.totalCount > data.pageSize && (
        <nav
          aria-label={t("memberDirectory.pagination")}
          className="flex items-center justify-center gap-2"
        >
          <Button
            variant="outline"
            size="sm"
            disabled={page <= 1}
            onClick={() => setParam("page", page - 1)}
            leftIcon={<ChevronLeft className="size-3.5" />}
          >
            {t("memberDirectory.previous")}
          </Button>
          <span className="px-2 text-xs font-semibold text-neutral-700 dark:text-zinc-300">
            {page} / {totalPages}
          </span>
          <Button
            variant="outline"
            size="sm"
            disabled={page >= totalPages}
            onClick={() => setParam("page", page + 1)}
            rightIcon={<ChevronRight className="size-3.5" />}
          >
            {t("memberDirectory.next")}
          </Button>
        </nav>
      )}
    </div>
  );
}
