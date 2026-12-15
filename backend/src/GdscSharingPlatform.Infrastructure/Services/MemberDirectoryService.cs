using FluentValidation;
using GdscSharingPlatform.Application.Common.Exceptions;
using GdscSharingPlatform.Application.Common.Interfaces;
using GdscSharingPlatform.Application.Features.Memberships.Interfaces;
using GdscSharingPlatform.Application.Features.Memberships.Models;
using GdscSharingPlatform.Domain.Enums;
using GdscSharingPlatform.Domain.Memberships;
using GdscSharingPlatform.Infrastructure.Persistence;
using Microsoft.EntityFrameworkCore;

namespace GdscSharingPlatform.Infrastructure.Services;

public sealed class MemberDirectoryService(
    ApplicationDbContext db,
    ICurrentUserService currentUser,
    IValidator<MemberDirectoryQuery> validator) : IMemberDirectoryService
{
    private static readonly MemberDirectoryGroupDepartment LeadDepartment = new("LEAD", "Ban Lead", "lead");

    public async Task<MemberDirectoryPage> ListAsync(MemberDirectoryQuery query, CancellationToken cancellationToken)
    {
        var activeUsers = db.Users.AsNoTracking().Where(user => !user.IsDeleted && user.Status == UserStatus.Active);
        if (currentUser.UserId is not Guid readerId || !await activeUsers.AnyAsync(user => user.Id == readerId, cancellationToken))
            throw new ForbiddenAccessException("An active account is required.");

        await validator.ValidateAndThrowAsync(query, cancellationToken);

        var leadershipAssignments = db.RoleAssignments.AsNoTracking()
            .Where(assignment => assignment.IsActive && assignment.ClubRole.IsActive
                && (assignment.ClubRole.Code == SystemClubRoles.Lead || assignment.ClubRole.Code == SystemClubRoles.SubLead));
        var departments = db.DepartmentMemberships.AsNoTracking()
            .Where(membership => membership.IsActive && membership.Department.IsActive && !membership.Department.IsDeleted);
        if (query.Department is { } departmentSlug)
            departments = departments.Where(membership => membership.Department.Slug == departmentSlug);

        // Keep all matches on the same department membership, which belongs to exactly one Gen.
        var roleCode = query.Role switch
        {
            MemberDirectoryRole.Lead => SystemClubRoles.Lead,
            MemberDirectoryRole.SubLead => SystemClubRoles.SubLead,
            _ => null
        };
        if (roleCode is not null)
            departments = departments.Where(membership => leadershipAssignments.Any(assignment =>
                assignment.DepartmentMembershipId == membership.Id && assignment.ClubRole.Code == roleCode));
        else if (query.Role == MemberDirectoryRole.Member)
            departments = departments.Where(membership =>
                !leadershipAssignments.Any(assignment => assignment.DepartmentMembershipId == membership.Id));

        var memberships = db.ClubMemberships.AsNoTracking().Where(membership => membership.IsActive);
        if (query.Generation is { } generation)
            memberships = memberships.Where(membership => membership.Generation.Number == generation);
        if (query.Role.HasValue || query.Department is not null
            || query.GroupBy is MemberDirectoryGrouping.Role or MemberDirectoryGrouping.GenerationRole)
            memberships = memberships.Where(membership =>
                departments.Any(department => department.ClubMembershipId == membership.Id));

        var users = activeUsers.Where(user => memberships.Any(membership => membership.UserId == user.Id));
        if (query.MemberId is { } memberId)
            users = users.Where(user => user.Id == memberId);
        var total = await users.CountAsync(cancellationToken);
        var pageUsers = await users.OrderBy(user => user.DisplayName ?? user.FullName).ThenBy(user => user.Id)
            .Skip((query.Page - 1) * query.PageSize).Take(query.PageSize)
            .Select(user => new { user.Id, DisplayName = user.DisplayName ?? user.FullName, user.AvatarUrl })
            .ToListAsync(cancellationToken);
        if (pageUsers.Count == 0)
            return new MemberDirectoryPage([], [], total, query.Page, query.PageSize);

        var ids = pageUsers.Select(user => user.Id).ToArray();
        var contexts = await memberships.Where(membership => ids.Contains(membership.UserId))
            .OrderBy(membership => membership.Generation.Number)
            .Select(membership => new
            {
                membership.UserId,
                Generation = new MemberDirectoryGeneration(membership.GenerationId, membership.Generation.Number, membership.Generation.Name),
                Departments = departments.Where(department => department.ClubMembershipId == membership.Id)
                    .OrderBy(department => department.Department.SortOrder).ThenBy(department => department.Department.Slug)
                    .Select(department => new
                    {
                        Department = new MemberDirectoryDepartment(department.DepartmentId, department.Department.Code,
                            department.Department.Name, department.Department.Slug),
                        LeadershipCodes = leadershipAssignments
                            .Where(assignment => assignment.DepartmentMembershipId == department.Id)
                            .Select(assignment => assignment.ClubRole.Code).ToList()
                    }).ToList()
            }).AsSplitQuery().ToListAsync(cancellationToken);

        var membershipsByUser = contexts.ToLookup(context => context.UserId, context => new MemberDirectoryMembership(
            context.Generation,
            context.Departments.SelectMany(department => Classify(department.LeadershipCodes)
                .Where(role => !query.Role.HasValue || role == query.Role)
                .Select(role => new MemberDirectoryPosition(department.Department, role,
                    role == MemberDirectoryRole.Member
                        ? new MemberDirectoryGroupDepartment(department.Department.Code, department.Department.Name, department.Department.Slug)
                        : LeadDepartment)))
                .ToArray()));
        var items = pageUsers.Select(user =>
            new MemberDirectoryMember(user.Id, user.DisplayName, user.AvatarUrl, membershipsByUser[user.Id].ToArray()))
            .ToArray();

        return new MemberDirectoryPage(items, Group(items, query.GroupBy), total, query.Page, query.PageSize);
    }

    private static IEnumerable<MemberDirectoryRole> Classify(IReadOnlyCollection<string> leadershipCodes)
    {
        if (leadershipCodes.Count == 0) yield return MemberDirectoryRole.Member;
        if (leadershipCodes.Contains(SystemClubRoles.Lead)) yield return MemberDirectoryRole.Lead;
        if (leadershipCodes.Contains(SystemClubRoles.SubLead)) yield return MemberDirectoryRole.SubLead;
    }

    private sealed record GroupEntry(MemberDirectoryGeneration? Generation, MemberDirectoryRole? Role, Guid MemberId);

    private static IReadOnlyList<MemberDirectoryGroup> Group(
        IReadOnlyList<MemberDirectoryMember> members, MemberDirectoryGrouping grouping)
    {
        if (grouping == MemberDirectoryGrouping.None) return [];

        var entries = grouping == MemberDirectoryGrouping.Generation
            ? members.SelectMany(member => member.Memberships.Select(membership =>
                new GroupEntry(membership.Generation, null, member.Id)))
            : members.SelectMany(member => member.Memberships.SelectMany(membership => membership.Positions.Select(position =>
                new GroupEntry(grouping == MemberDirectoryGrouping.GenerationRole ? membership.Generation : null, position.Role, member.Id))));

        return entries.GroupBy(entry => (entry.Generation, entry.Role))
            .OrderBy(group => group.Key.Generation?.Number).ThenBy(group => group.Key.Role)
            .Select(group => new MemberDirectoryGroup(group.Key.Generation, group.Key.Role,
                group.Select(entry => entry.MemberId).Distinct().ToArray()))
            .ToArray();
    }
}
