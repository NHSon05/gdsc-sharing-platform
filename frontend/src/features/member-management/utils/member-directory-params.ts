import type {
  MemberDirectoryMember,
  MemberDirectoryQuery,
} from "../types/member-management.types";

// API max; one page keeps the whole tree on a single page.
const PAGE_SIZE = 100;

function positiveInt(value: string | null): number | undefined {
  const n = Number(value);
  return Number.isInteger(n) && n > 0 ? n : undefined;
}

/** URL params are untrusted: keep only values the API accepts. */
export function parseDirectoryParams(
  params: URLSearchParams
): MemberDirectoryQuery {
  const memberId = params.get("memberId");
  if (
    memberId &&
    /^[a-f0-9]{8}-(?:[a-f0-9]{4}-){3}[a-f0-9]{12}$/i.test(memberId)
  ) {
    return { memberId, page: 1, pageSize: PAGE_SIZE };
  }
  return {
    generation: positiveInt(params.get("generation")),
    page: positiveInt(params.get("page")) ?? 1,
    pageSize: PAGE_SIZE,
  };
}

/** The Community department's Lead heads the whole club and is the root of the tree. */
export const ROOT_DEPARTMENT_SLUG = "community";

export interface MemberTreeBranch {
  slug: string;
  name: string;
  leads: MemberDirectoryMember[];
  viceLeads: MemberDirectoryMember[];
  members: MemberDirectoryMember[];
}

export interface MemberTree {
  root: MemberDirectoryMember[];
  branches: MemberTreeBranch[];
}

/**
 * Builds Community Lead → department Lead → Vice Lead → Members.
 * Positions are per department, so someone leading two departments appears in both branches.
 */
export function buildMemberTree(
  members: MemberDirectoryMember[],
  departmentOrder: string[]
): MemberTree {
  const root: MemberDirectoryMember[] = [];
  const branches = new Map<string, MemberTreeBranch>();
  const add = (
    list: MemberDirectoryMember[],
    member: MemberDirectoryMember
  ) => {
    if (!list.includes(member)) list.push(member);
  };

  for (const member of members) {
    for (const { positions } of member.memberships) {
      for (const { department, role } of positions) {
        if (department.slug === ROOT_DEPARTMENT_SLUG && role === "Lead") {
          add(root, member);
          continue;
        }
        const branch = branches.get(department.slug) ?? {
          slug: department.slug,
          name: department.name,
          leads: [],
          viceLeads: [],
          members: [],
        };
        branches.set(department.slug, branch);
        add(
          role === "Lead"
            ? branch.leads
            : role === "SubLead"
              ? branch.viceLeads
              : branch.members,
          member
        );
      }
    }
  }

  const rank = (slug: string) => {
    const index = departmentOrder.indexOf(slug);
    return index === -1 ? departmentOrder.length : index;
  };
  return {
    root,
    branches: [...branches.values()].sort(
      (a, b) => rank(a.slug) - rank(b.slug) || a.name.localeCompare(b.name)
    ),
  };
}
