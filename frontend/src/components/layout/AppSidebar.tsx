"use client";

import Link from "next/link";
import { usePathname } from "next/navigation";
import { ArrowUpRight, Layers } from "lucide-react";
import { UserAvatar } from "@/components/ui/user-avatar";
import { useTranslation } from "@/core/i18n/i18n.context";
import type { CurrentUserDto } from "@/features/auth/types/auth.types";
import { useProfileQuery } from "@/features/profile/hooks/use-profile-query";
import { cn } from "@/lib/utils";
import { ADMIN_NAV_ITEM, MAIN_NAV_ITEMS } from "./sidebar.config";

export function AppSidebar({
  user,
  onNavigate,
}: {
  user: CurrentUserDto;
  onNavigate?: () => void;
}) {
  const { t } = useTranslation();
  const pathname = usePathname();
  const profile = useProfileQuery();
  const isAdmin = user.roles.includes("Admin");
  const departments = (profile.data?.memberships ?? [])
    .filter((membership) => membership.isActive)
    .flatMap(({ generation, departments }) =>
      departments
        .filter(
          (membership) =>
            membership.isActive !== false && membership.department.name
        )
        .map((membership) => ({ ...membership, generation }))
    );
  const role =
    (isAdmin && "Administrator") ||
    departments.find(
      (membership) => membership.isPrimary && membership.roles.length
    )?.roles[0]?.name ||
    departments.find((membership) => membership.roles.length)?.roles[0]?.name ||
    user.roles[0] ||
    "Member";
  const items = isAdmin ? [...MAIN_NAV_ITEMS, ADMIN_NAV_ITEM] : MAIN_NAV_ITEMS;
  const activeHref = items
    .filter(
      ({ href }) =>
        pathname === href || (href !== "/" && pathname.startsWith(href + "/"))
    )
    .sort((a, b) => b.href.length - a.href.length)[0]?.href;

  return (
    <div className="grid gap-4">
      <div className="bg-card rounded-2xl p-4">
        <Link
          href="/profile"
          onNavigate={onNavigate}
          aria-label="Profile"
          className="focus-visible:outline-ring flex min-w-0 items-center gap-3 rounded-md focus-visible:outline-2"
        >
          <UserAvatar
            name={profile.data?.displayName || user.displayName}
            avatarUrl={profile.data?.avatarUrl ?? user.avatarUrl}
            isAdmin={isAdmin}
            size="md"
          />
          <div className="min-w-0">
            <p className="text-card-foreground text-md truncate font-bold">
              {profile.data?.displayName || user.displayName}
            </p>
            <p className="text-muted-foreground mt-0.5 truncate text-xs">
              {role}
            </p>
          </div>
        </Link>
      </div>

      <div className="bg-card rounded-2xl p-4">
        <nav aria-label="Main navigation">
          <ul className="grid gap-1">
            {items.map(({ href, titleKey, icon: Icon }) => {
              const active = href === activeHref;
              const title = t(titleKey);

              return (
                <li key={href}>
                  <Link
                    href={href}
                    onNavigate={onNavigate}
                    aria-current={active ? "page" : undefined}
                    className={cn(
                      "focus-visible:outline-ring text-md flex min-h-12 items-center gap-2.5 rounded-lg px-3 font-semibold focus-visible:outline-2 motion-safe:transition-colors",
                      active
                        ? "bg-brand-muted text-blue-700 dark:text-blue-300"
                        : "text-card-foreground hover:bg-accent"
                    )}
                  >
                    <Icon aria-hidden={true} className="size-4.5 shrink-0" />
                    <span className="min-w-0 truncate">{title}</span>
                  </Link>
                </li>
              );
            })}
          </ul>
        </nav>

        <section
          aria-label="My departments"
          className="border-border/80 mx-1 mt-3 space-y-2 border-t pt-3 pb-1"
        >
          <Link
            href="/profile?tab=groups"
            onNavigate={onNavigate}
            className="text-muted-foreground hover:text-foreground focus-visible:outline-ring text-md flex items-center justify-between gap-2 rounded-md px-2 font-bold focus-visible:outline-2"
          >
            My departments{" "}
            <ArrowUpRight aria-hidden="true" className="size-3.5" />
          </Link>
          {profile.isPending ? (
            <p
              role="status"
              className="text-muted-foreground px-2 py-2 text-xs"
            >
              Loading departments…
            </p>
          ) : profile.isError ? (
            <div className="text-muted-foreground space-y-1 px-2 text-xs">
              <p>Unable to load departments.</p>
              <button
                type="button"
                onClick={() => void profile.refetch()}
                className="text-brand-hover focus-visible:outline-ring cursor-pointer font-semibold underline focus-visible:outline-2 dark:text-blue-300"
              >
                Retry
              </button>
            </div>
          ) : departments.length > 0 ? (
            <ul className="grid gap-1">
              {departments.map(({ id, department, generation }) => (
                <li
                  key={id}
                  className="text-md flex items-center gap-2 rounded-lg px-2 py-1.5"
                >
                  <span className="bg-brand-muted text-brand grid size-7 shrink-0 place-items-center rounded-md">
                    <Layers aria-hidden="true" className="size-4" />
                  </span>
                  <span className="text-card-foreground min-w-0 font-semibold wrap-break-word">
                    {department.name}
                  </span>
                  <span aria-hidden="true" className="text-border">
                    |
                  </span>
                  <span className="text-muted-foreground shrink-0 whitespace-nowrap">
                    {generation.name || `Gen ${generation.number}`}
                  </span>
                </li>
              ))}
            </ul>
          ) : (
            <p className="text-muted-foreground px-2 py-1 text-xs">
              No active departments.
            </p>
          )}
        </section>
      </div>
    </div>
  );
}
