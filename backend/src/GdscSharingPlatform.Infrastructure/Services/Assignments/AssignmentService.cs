using GdscSharingPlatform.Application.Common.Exceptions;
using GdscSharingPlatform.Application.Features.Assignments;
using GdscSharingPlatform.Domain.Assignments;
using GdscSharingPlatform.Domain.Departments;
using GdscSharingPlatform.Domain.Enums;
using GdscSharingPlatform.Domain.Memberships;
using GdscSharingPlatform.Infrastructure.Identity;
using GdscSharingPlatform.Infrastructure.Persistence;
using GdscSharingPlatform.Infrastructure.Services.Sharing;
using Microsoft.EntityFrameworkCore;

namespace GdscSharingPlatform.Infrastructure.Services.Assignments;

public sealed partial class AssignmentService(SharingOperations op, SocialOperations social, TimeProvider clock)
    : IAssignmentService
{
    private ApplicationDbContext Db => op.Db;
    private Guid UserId => op.UserId;
    private IQueryable<Department> Departments => Db.Departments.AsNoTracking().Where(d => d.IsActive && !d.IsDeleted);
    private IQueryable<ApplicationUser> ActiveUsers => Db.Users.AsNoTracking()
        .Where(u => !u.IsDeleted && u.Status == UserStatus.Active);

    private IQueryable<Guid> LedDepartments => Db.RoleAssignments.AsNoTracking()
        .Where(r => r.IsActive && r.ClubRole.IsActive &&
            (r.ClubRole.Code == SystemClubRoles.Lead || r.ClubRole.Code == SystemClubRoles.SubLead) &&
            r.DepartmentMembership.IsActive && r.DepartmentMembership.ClubMembership.IsActive &&
            r.DepartmentMembership.ClubMembership.UserId == UserId)
        .Select(r => r.DepartmentMembership.DepartmentId);

    private IQueryable<Department> ManagedDepartments => op.IsAdmin ? Departments :
        Departments.Where(d => LedDepartments.Contains(d.Id) ||
            Db.DepartmentAssigners.Any(g => g.DepartmentId == d.Id && g.UserId == UserId));

    private Task<Guid[]> ManagedDepartmentIdsAsync(CancellationToken ct) =>
        ManagedDepartments.Select(d => d.Id).ToArrayAsync(ct);

    private Task<bool> CanManageAsync(Guid departmentId, CancellationToken ct) =>
        ManagedDepartments.AnyAsync(d => d.Id == departmentId, ct);

    private async Task RequireManagerAsync(Guid departmentId, CancellationToken ct)
    {
        if (!await CanManageAsync(departmentId, ct)) throw new ForbiddenAccessException();
    }

    private IQueryable<ApplicationUser> Members(Guid departmentId) =>
        ActiveUsers.Where(u => Db.DepartmentMemberships.Any(m => m.DepartmentId == departmentId &&
            m.IsActive && m.ClubMembership.IsActive && m.ClubMembership.UserId == u.Id));

    public async Task<IReadOnlyList<AssignmentDepartment>> ListManagedDepartmentsAsync(CancellationToken ct)
    {
        await op.RequireReaderAsync(ct);
        return await ManagedDepartments.OrderBy(d => d.SortOrder).ThenBy(d => d.Name)
            .Select(d => new AssignmentDepartment(d.Id, d.Name, d.Slug)).ToListAsync(ct);
    }

    public async Task<IReadOnlyList<AssignmentUser>> ListMembersAsync(Guid departmentId, CancellationToken ct)
    {
        await op.RequireReaderAsync(ct);
        await RequireManagerAsync(departmentId, ct);
        return await Members(departmentId).OrderBy(u => u.DisplayName ?? u.FullName)
            .Select(u => new AssignmentUser(u.Id, u.DisplayName ?? u.FullName, u.AvatarUrl)).ToListAsync(ct);
    }

    public Task SetAssignerAsync(Guid departmentId, Guid userId, bool grant, CancellationToken ct) =>
        op.WriteAsync(async () =>
        {
            // Admins and the department's Lead / Vice Lead grant; delegates cannot delegate further.
            if (!await Departments.AnyAsync(d => d.Id == departmentId && (op.IsAdmin || LedDepartments.Contains(d.Id)), ct))
                throw new ForbiddenAccessException();
            var existing = await Db.DepartmentAssigners.FindAsync([departmentId, userId], ct);
            if (grant && existing is null)
            {
                if (userId == UserId || !await ActiveUsers.AnyAsync(u => u.Id == userId, ct))
                    throw new ApplicationValidationException("userId", "Choose another active user.");
                Db.DepartmentAssigners.Add(new(departmentId, userId, UserId));
            }
            if (!grant && existing is not null) Db.DepartmentAssigners.Remove(existing);
            return true;
        }, ct);

    private async Task ValidateDetailsAsync(CreateAssignmentRequest request, CancellationToken ct)
    {
        await op.ValidateAsync(request, ct);
        await RequireManagerAsync(request.DepartmentId, ct);
        if (request.RoadmapNodeId is Guid nodeId && !await Db.RoadmapNodes.AnyAsync(n =>
            n.Id == nodeId && n.IsActive && n.Roadmap.Status != RoadmapStatus.Draft, ct))
            throw new ApplicationValidationException("roadmapNodeId", "Choose a visible roadmap node.");
    }

    private async Task CheckAssigneesAsync(Guid departmentId, Guid[] ids, CancellationToken ct)
    {
        var candidates = op.IsAdmin ? ActiveUsers : Members(departmentId);
        if (await candidates.CountAsync(u => ids.Contains(u.Id), ct) != ids.Distinct().Count())
            throw new ApplicationValidationException("assigneeIds", "Select active members within your scope.");
    }

    private async Task<Assignment> ManagedAsync(Guid id, long version, CancellationToken ct)
    {
        var assignment = await Db.Assignments.Include(a => a.Assignees).Include(a => a.Submissions)
            .AsSplitQuery().SingleOrDefaultAsync(a => a.Id == id, ct) ?? throw new NotFoundException("Assignment", id);
        await RequireManagerAsync(assignment.DepartmentId, ct);
        SharingOperations.CheckVersion(assignment.Version, version);
        return assignment;
    }

    private static void Transition(Action action)
    {
        try { action(); }
        catch (InvalidOperationException e) { throw new ConflictException(e.Message); }
    }

    private Task NotifyAsync(Assignment assignment, IEnumerable<Guid> users, CancellationToken ct) =>
        social.NotifyAsync(users, NotificationType.AssignmentAssigned, "Assignment", assignment.Id,
            "New assignment", assignment.Title, $"/assignments/{assignment.Id}", ct);

    public async Task<AssignmentResponse> CreateAsync(CreateAssignmentRequest request, CancellationToken ct)
    {
        var id = await op.WriteAsync(async () =>
        {
            await ValidateDetailsAsync(request, ct);
            await CheckAssigneesAsync(request.DepartmentId, request.AssigneeIds, ct);
            var assignment = new Assignment(request.DepartmentId, request.Title, request.Instructions,
                request.DueAtUtc.ToUniversalTime(), UserId, request.RoadmapNodeId);
            assignment.ReplaceAssignees(request.AssigneeIds, UserId, clock.GetUtcNow());
            Db.Assignments.Add(assignment);
            return assignment.Id;
        }, ct);
        return await GetAsync(id, ct);
    }

    public async Task<AssignmentResponse> UpdateAsync(Guid id, UpdateAssignmentRequest request, long version, CancellationToken ct)
    {
        await op.WriteAsync(async () =>
        {
            var a = await ManagedAsync(id, version, ct);
            var details = new CreateAssignmentRequest(request.DepartmentId ?? a.DepartmentId, request.Title ?? a.Title,
                request.DueAtUtc ?? a.DueAtUtc, request.AssigneeIds ?? a.Assignees.Select(x => x.UserId).ToArray(),
                request.HasNode ? request.RoadmapNodeId : a.RoadmapNodeId,
                request.HasInstructions ? request.Instructions : a.Instructions);
            await ValidateDetailsAsync(details, ct);
            if (request.AssigneeIds is not null || details.DepartmentId != a.DepartmentId)
                await CheckAssigneesAsync(details.DepartmentId, details.AssigneeIds, ct);
            Transition(() => a.Update(details.DepartmentId, details.Title, details.Instructions,
                details.DueAtUtc.ToUniversalTime(), details.RoadmapNodeId, UserId));
            if (request.AssigneeIds is not null) await ReplaceAsync(a, request.AssigneeIds, ct);
            return true;
        }, ct);
        return await GetAsync(id, ct);
    }

    public Task DeleteAsync(Guid id, long version, CancellationToken ct) => op.WriteAsync(async () =>
    {
        var a = await ManagedAsync(id, version, ct);
        if (!a.CanDelete) throw new ConflictException("Only drafts can be deleted.");
        Db.Assignments.Remove(a);
        return true;
    }, ct);

    public async Task<AssignmentResponse> PublishAsync(Guid id, long version, CancellationToken ct)
    {
        await op.WriteAsync(async () =>
        {
            var a = await ManagedAsync(id, version, ct);
            var ids = a.Assignees.Select(x => x.UserId).ToArray();
            await CheckAssigneesAsync(a.DepartmentId, ids, ct);
            Transition(() => a.Publish(UserId, clock.GetUtcNow()));
            await NotifyAsync(a, ids, ct);
            return true;
        }, ct);
        return await GetAsync(id, ct);
    }

    public async Task<AssignmentResponse> CloseAsync(Guid id, long version, CancellationToken ct)
    {
        await op.WriteAsync(async () =>
        {
            var a = await ManagedAsync(id, version, ct);
            Transition(() => a.Close(UserId, clock.GetUtcNow()));
            return true;
        }, ct);
        return await GetAsync(id, ct);
    }

    private async Task ReplaceAsync(Assignment a, Guid[] ids, CancellationToken ct)
    {
        IReadOnlyList<Guid> added = [];
        Transition(() => added = a.ReplaceAssignees(ids, UserId, clock.GetUtcNow()));
        if (a.Status == AssignmentStatus.Published && added.Count > 0) await NotifyAsync(a, added, ct);
    }

    public async Task<AssignmentResponse> ReplaceAssigneesAsync(Guid id, ReplaceAssigneesRequest request,
        long version, CancellationToken ct)
    {
        await op.WriteAsync(async () =>
        {
            var a = await ManagedAsync(id, version, ct);
            await CheckAssigneesAsync(a.DepartmentId, request.UserIds, ct);
            await ReplaceAsync(a, request.UserIds, ct);
            return true;
        }, ct);
        return await GetAsync(id, ct);
    }

    public async Task<SubmissionResponse> SubmitAsync(Guid id, SubmitAssignmentRequest request, long? version, CancellationToken ct)
    {
        await op.WriteAsync(async () =>
        {
            var a = await Db.Assignments.Include(x => x.Assignees.Where(m => m.UserId == UserId))
                .Include(x => x.Submissions.Where(s => s.UserId == UserId)).AsSplitQuery()
                .SingleOrDefaultAsync(x => x.Id == id, ct) ?? throw new NotFoundException("Assignment", id);
            if (a.Assignees.Count == 0) throw new ForbiddenAccessException();
            await op.ValidateAsync(request, ct);
            var previous = a.Submissions.SingleOrDefault();
            if (previous is not null)
            {
                if (previous.Status == AssignmentSubmissionStatus.Approved)
                    throw new ConflictException("An approved submission is locked.");
                if (version is null) throw new ConflictException("A submission already exists. Reload before replacing it.");
                SharingOperations.CheckVersion(previous.Version, version.Value);
            }
            else if (version.HasValue) throw new PreconditionFailedException();
            if (request.SharingContentId is Guid postId && !await Db.SharingContents.AnyAsync(p =>
                p.Id == postId && p.Status == SharingContentStatus.Published &&
                p.Authors.Any(u => u.UserId == UserId && u.AuthorRole == SharingAuthorRole.Owner), ct))
                throw new ApplicationValidationException("sharingContentId", "Choose one of your own published posts.");
            Transition(() => a.Submit(UserId, request.SharingContentId, request.Url, request.Note, clock.GetUtcNow()));
            if (previous is null) Db.AssignmentSubmissions.Add(a.Submissions.Single());
            return true;
        }, ct);
        return (await SubmissionsAsync([id], UserId, ct)).Single().Response;
    }

    public async Task<SubmissionResponse> ReviewAsync(Guid id, Guid userId, ReviewSubmissionRequest request,
        long version, CancellationToken ct)
    {
        await op.WriteAsync(async () =>
        {
            await RequireAssignmentManagerAsync(id, ct);
            await op.ValidateAsync(request, ct);
            var s = await Db.AssignmentSubmissions.SingleOrDefaultAsync(x => x.AssignmentId == id && x.UserId == userId, ct)
                ?? throw new NotFoundException("Submission", userId);
            if (s.Status != AssignmentSubmissionStatus.Submitted) throw new ConflictException("Only submitted work can be reviewed.");
            SharingOperations.CheckVersion(s.Version, version);
            var approved = request.Decision == "Approve";
            s.Review(approved, request.Note, UserId, clock.GetUtcNow());
            await social.NotifyAsync([userId], NotificationType.SubmissionReviewed, "Assignment", id,
                "Submission reviewed", approved ? "Your submission was approved." : "Your submission needs changes.",
                $"/assignments/{id}", ct);
            return true;
        }, ct);
        return (await SubmissionsAsync([id], userId, ct)).Single().Response;
    }
}
