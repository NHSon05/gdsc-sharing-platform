import {
  memberDirectoryRoles,
  type MemberDirectoryMember,
  type MemberDirectoryQuery,
  type MemberDirectoryRole,
} from "../types/member-management.types";

// API max; one page keeps a department group from splitting across pages.
const PAGE_SIZE = 100;
const SLUG = /^[a-z0-9]+(?:-[a-z0-9]+)*$/;

function positiveInt(value: string | null): number | undefined {
  const n = Number(value);
  return Number.isInteger(n) && n > 0 ? n : undefined;
}

/** URL params are untrusted: keep only values the API accepts. */
export function parseDirectoryParams(
  params: URLSearchParams
): MemberDirectoryQuery {
  const role = params.get("role");
  const department = params.get("department");
  return {
    generation: positiveInt(params.get("generation")),
    role: memberDirectoryRoles.includes(role as MemberDirectoryRole)
      ? (role as MemberDirectoryRole)
      : undefined,
    department: department && SLUG.test(department) ? department : undefined,
    page: positiveInt(params.get("page")) ?? 1,
    pageSize: PAGE_SIZE,
  };
}

export interface MemberDirectorySection {
  slug: string;
  name: string;
  members: MemberDirectoryMember[];
}

/** Groups members by each position's groupDepartment: Lead/Sub Lead → "lead", others → their department. */
export function groupByDepartment(
  members: MemberDirectoryMember[],
  departmentOrder: string[]
): MemberDirectorySection[] {
  const sections = new Map<string, MemberDirectorySection>();
  for (const member of members) {
    for (const membership of member.memberships) {
      for (const { groupDepartment } of membership.positions) {
        const section = sections.get(groupDepartment.slug) ?? {
          slug: groupDepartment.slug,
          name: groupDepartment.name,
          members: [],
        };
        if (!section.members.includes(member)) section.members.push(member);
        sections.set(groupDepartment.slug, section);
      }
    }
  }
  const rank = (slug: string) => {
    if (slug === "lead") return -1;
    const index = departmentOrder.indexOf(slug);
    return index === -1 ? departmentOrder.length : index;
  };
  return [...sections.values()].sort(
    (a, b) => rank(a.slug) - rank(b.slug) || a.name.localeCompare(b.name)
  );
}
