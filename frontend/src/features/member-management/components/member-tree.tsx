"use client";

import { ChevronDown, Crown } from "lucide-react";
import { Badge } from "@/components/ui/badge";
import { UserAvatar } from "@/components/ui/user-avatar";
import { useTranslation } from "@/core/i18n/i18n.context";
import { cn } from "@/lib/utils";
import type { MemberDirectoryMember } from "../types/member-management.types";
import type {
  MemberTree,
  MemberTreeBranch,
} from "../utils/member-directory-params";

/** Vertical connector between two levels of the chart. */
function Stub({ className }: { className?: string }) {
  return (
    <span
      aria-hidden="true"
      className={cn(
        "block h-6 w-px bg-neutral-300 dark:bg-zinc-700",
        className
      )}
    />
  );
}

export function MemberCard({
  member,
  highlight = false,
}: {
  member: MemberDirectoryMember;
  highlight?: boolean;
}) {
  const { t } = useTranslation();
  return (
    <div
      className={cn(
        "flex w-60 gap-3 rounded-2xl border bg-white p-3 text-left dark:bg-zinc-900",
        highlight
          ? "border-brand/40 ring-brand/10 ring-4"
          : "border-neutral-200 dark:border-zinc-800"
      )}
    >
      <UserAvatar
        name={member.displayName}
        avatarUrl={member.avatarUrl}
        isAdmin={false}
      />
      <div className="min-w-0 flex-1 space-y-1">
        <p className="truncate text-sm font-semibold text-neutral-900 dark:text-white">
          {member.displayName}
        </p>
        {/* Every position, so people holding roles in two departments are easy to spot. */}
        <div className="flex flex-wrap gap-1">
          {member.memberships.flatMap((m) =>
            m.positions.map((p) => (
              <Badge
                key={`${m.generation.id}-${p.department.id}-${p.role}`}
                variant="secondary"
                className="py-0 text-[11px]"
              >
                {t(`memberDirectory.roles.${p.role}`)} · {p.department.name}
              </Badge>
            ))
          )}
        </div>
      </div>
    </div>
  );
}

function Level({
  title,
  members,
}: {
  title: string;
  members: MemberDirectoryMember[];
}) {
  return (
    <div className="flex flex-col items-center gap-2">
      <p className="text-xs font-semibold tracking-wide text-neutral-500 uppercase dark:text-zinc-400">
        {title} · {members.length}
      </p>
      <ul className="flex flex-col items-center gap-2">
        {members.map((member) => (
          <li key={member.id}>
            <MemberCard member={member} />
          </li>
        ))}
      </ul>
    </div>
  );
}

function Department({ branch }: { branch: MemberTreeBranch }) {
  const { t } = useTranslation();
  const levels = [
    { key: "Lead", members: branch.leads },
    { key: "SubLead", members: branch.viceLeads },
    { key: "Member", members: branch.members },
  ] as const;
  const total =
    branch.leads.length + branch.viceLeads.length + branch.members.length;

  return (
    <details
      open
      className="group rounded-3xl border border-neutral-200 bg-neutral-50/60 p-4 dark:border-zinc-800 dark:bg-zinc-900/40"
    >
      <summary className="flex cursor-pointer list-none items-center justify-center gap-2 text-base font-bold text-neutral-900 dark:text-white [&::-webkit-details-marker]:hidden">
        <ChevronDown
          aria-hidden="true"
          className="size-4 -rotate-90 text-neutral-400 transition-transform group-open:rotate-0"
        />
        {branch.name}
        <span className="rounded-full bg-neutral-100 px-2 py-0.5 text-xs font-semibold text-neutral-500 dark:bg-zinc-800 dark:text-zinc-400">
          {total}
        </span>
      </summary>
      <div className="mt-3 flex flex-col items-center">
        {levels
          .filter(({ members }) => members.length > 0)
          .map(({ key, members }, index) => (
            <div key={key} className="flex flex-col items-center">
              {index > 0 && <Stub />}
              <Level
                title={t(`memberDirectory.roles.${key}`)}
                members={members}
              />
            </div>
          ))}
      </div>
    </details>
  );
}

// Classic org-chart connectors: each child draws half of the shared top bar on either side
// plus a stub down to itself; the first/last child drop the outer half.
const childNode =
  "relative flex flex-col items-center px-3 pt-6 " +
  "before:absolute before:top-0 before:right-1/2 before:left-0 before:border-t before:border-neutral-300 dark:before:border-zinc-700 " +
  "after:absolute after:top-0 after:right-0 after:left-1/2 after:h-6 after:border-t after:border-l after:border-neutral-300 dark:after:border-zinc-700 " +
  "first:before:border-t-0 last:after:border-t-0";

export function MemberTreeView({ tree }: { tree: MemberTree }) {
  const { t } = useTranslation();

  return (
    // Unbounded width: the chart grows sideways and this region scrolls horizontally.
    <div
      tabIndex={0}
      role="region"
      aria-label={t("memberDirectory.title")}
      className="focus-visible:outline-ring w-full overflow-x-auto rounded-3xl border border-neutral-200 bg-white p-6 shadow-2xs focus-visible:outline-2 dark:border-zinc-800 dark:bg-zinc-900"
    >
      <div className="mx-auto flex w-max min-w-full flex-col items-center px-4">
        {tree.root.length > 0 && (
          <section
            aria-label={t("memberDirectory.communityLead")}
            className="flex flex-col items-center gap-2"
          >
            <p className="text-brand flex items-center gap-1.5 text-xs font-bold tracking-wide uppercase">
              <Crown aria-hidden="true" className="size-3.5" />
              {t("memberDirectory.communityLead")}
            </p>
            <ul className="flex justify-center gap-2">
              {tree.root.map((member) => (
                <li key={member.id}>
                  <MemberCard member={member} highlight />
                </li>
              ))}
            </ul>
          </section>
        )}

        {tree.branches.length > 0 && (
          <>
            {tree.root.length > 0 && <Stub />}
            <ul className="flex items-start">
              {tree.branches.map((branch) => (
                <li key={branch.slug} className={childNode}>
                  <Department branch={branch} />
                </li>
              ))}
            </ul>
          </>
        )}
      </div>
    </div>
  );
}
