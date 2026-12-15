using GdscSharingPlatform.Application.Common.Exceptions;
using GdscSharingPlatform.Application.Features.Assignments;
using GdscSharingPlatform.Domain.Assignments;
using GdscSharingPlatform.Domain.Enums;
using Microsoft.EntityFrameworkCore;

namespace GdscSharingPlatform.Infrastructure.Services.Assignments;

public sealed partial class AssignmentService
{
    private IQueryable<Assignment> Mine => Db.Assignments.AsNoTracking()
        .Where(a => a.Status != AssignmentStatus.Draft && a.Assignees.Any(m => m.UserId == UserId));

    private async Task RequireAssignmentManagerAsync(Guid id, CancellationToken ct)
    {
        var departmentId = await Db.Assignments.Where(a => a.Id == id).Select(a => (Guid?)a.DepartmentId)
            .SingleOrDefaultAsync(ct) ?? throw new NotFoundException("Assignment", id);
        await RequireManagerAsync(departmentId, ct);
    }

    public async Task<IReadOnlyList<SubmissionResponse>> ListSubmissionsAsync(Guid id, CancellationToken ct)
    {
        await op.RequireReaderAsync(ct);
        await RequireAssignmentManagerAsync(id, ct);
        return (await SubmissionsAsync([id], null, ct)).Select(x => x.Response).ToList();
    }

    private async Task<List<(Guid AssignmentId, SubmissionResponse Response)>> SubmissionsAsync(
        Guid[] ids, Guid? userId, CancellationToken ct)
    {
        var rows = await (from m in Db.AssignmentAssignees.AsNoTracking()
            where ids.Contains(m.AssignmentId) && (userId == null || m.UserId == userId)
            join u in Db.Users on m.UserId equals u.Id
            join submission in Db.AssignmentSubmissions on new { m.AssignmentId, m.UserId }
                equals new { submission.AssignmentId, submission.UserId } into work
            from s in work.DefaultIfEmpty()
            join post in Db.SharingContents.Where(p => p.Status == SharingContentStatus.Published)
                on s.SharingContentId equals post.Id into posts
            from p in posts.DefaultIfEmpty()
            orderby u.DisplayName ?? u.FullName, u.Id
            select new
            {
                m.AssignmentId, User = new AssignmentUser(u.Id, u.DisplayName ?? u.FullName, u.AvatarUrl),
                Post = p == null ? null : new AssignmentPost(p.Id, p.Title, p.Slug),
                Status = (AssignmentSubmissionStatus?)s.Status, s.Url, s.Note,
                Submitted = (DateTimeOffset?)s.SubmittedAtUtc, Late = (bool?)s.IsLate,
                s.ReviewNote, s.ReviewedAtUtc, Version = (long?)s.Version
            }).ToListAsync(ct);
        return rows.Select(r => (r.AssignmentId, new SubmissionResponse(r.User, r.Status?.ToString() ?? "NotSubmitted",
            r.Post, r.Url, r.Note, r.Submitted, r.Late ?? false, r.ReviewNote, r.ReviewedAtUtc, r.Version))).ToList();
    }

    private async Task<List<AssignmentResponse>> ProjectAsync(IQueryable<Assignment> source, Guid[] managed, CancellationToken ct)
    {
        var items = await (from a in source.AsNoTracking()
            join d in Db.Departments on a.DepartmentId equals d.Id
            join creator in Db.Users on a.CreatedByUserId equals creator.Id
            select new AssignmentResponse(a.Id, new AssignmentDepartment(d.Id, d.Name, d.Slug),
                Db.RoadmapNodes.Where(n => n.Id == a.RoadmapNodeId && n.IsActive && n.Roadmap.Status != RoadmapStatus.Draft)
                    .Select(n => new AssignmentNode(n.Id, n.Title, n.Roadmap.Slug)).FirstOrDefault(),
                a.Title, a.Instructions, a.DueAtUtc, a.Status,
                new AssignmentUser(creator.Id, creator.DisplayName ?? creator.FullName, creator.AvatarUrl),
                a.Assignees.Count, a.Submissions.Count,
                a.Submissions.Count(s => s.Status == AssignmentSubmissionStatus.Submitted),
                managed.Contains(a.DepartmentId), a.Assignees.Any(m => m.UserId == UserId), null, a.Version))
            .ToListAsync(ct);
        var ids = items.Where(x => x.IsAssignee && x.SubmittedCount > 0).Select(x => x.Id).ToArray();
        if (ids.Length == 0) return items;
        var mine = (await SubmissionsAsync(ids, UserId, ct)).Where(x => x.Response.Version.HasValue)
            .ToDictionary(x => x.AssignmentId, x => x.Response);
        return items.Select(x => x with { MySubmission = mine.GetValueOrDefault(x.Id) }).ToList();
    }

    public async Task<AssignmentResponse> GetAsync(Guid id, CancellationToken ct)
    {
        await op.RequireReaderAsync(ct);
        var managed = await ManagedDepartmentIdsAsync(ct);
        var source = Db.Assignments.Where(a => a.Id == id && (managed.Contains(a.DepartmentId) ||
            (a.Status != AssignmentStatus.Draft && a.Assignees.Any(m => m.UserId == UserId))));
        return (await ProjectAsync(source, managed, ct)).SingleOrDefault() ?? throw new NotFoundException("Assignment", id);
    }

    public async Task<IReadOnlyList<AssignmentResponse>> ListForNodeAsync(Guid nodeId, CancellationToken ct)
    {
        await op.RequireReaderAsync(ct);
        var managed = await ManagedDepartmentIdsAsync(ct);
        return await ProjectAsync(Db.Assignments.Where(a => a.RoadmapNodeId == nodeId &&
            a.Status == AssignmentStatus.Published &&
            (managed.Contains(a.DepartmentId) || a.Assignees.Any(m => m.UserId == UserId)))
            .OrderBy(a => a.DueAtUtc), managed, ct);
    }

    public async Task<AssignmentPage> ListMineAsync(AssignmentQuery query, CancellationToken ct)
    {
        await op.RequireReaderAsync(ct);
        await op.ValidateAsync(query, ct);
        var source = query.State switch
        {
            "approved" => Mine.Where(a => a.Submissions.Any(s => s.UserId == UserId && s.Status == AssignmentSubmissionStatus.Approved)),
            "submitted" => Mine.Where(a => a.Submissions.Any(s => s.UserId == UserId && s.Status == AssignmentSubmissionStatus.Submitted)),
            "todo" => Mine.Where(a => !a.Submissions.Any(s => s.UserId == UserId && s.Status != AssignmentSubmissionStatus.ChangesRequested)),
            _ => Mine
        };
        return await PageAsync(source.OrderBy(a => a.DueAtUtc).ThenBy(a => a.Id), query,
            await ManagedDepartmentIdsAsync(ct), null, ct);
    }

    public async Task<AssignmentPage> ListManagedAsync(AssignmentQuery query, CancellationToken ct)
    {
        await op.RequireReaderAsync(ct);
        await op.ValidateAsync(query, ct);
        var managed = await ManagedDepartmentIdsAsync(ct);
        if (managed.Length == 0 || (query.DepartmentId is Guid id && !managed.Contains(id)))
            throw new ForbiddenAccessException();
        var source = Db.Assignments.AsNoTracking().Where(a => managed.Contains(a.DepartmentId));
        if (query.DepartmentId.HasValue) source = source.Where(a => a.DepartmentId == query.DepartmentId);
        if (query.Status.HasValue) source = source.Where(a => a.Status == query.Status);
        var stats = new AssignmentStats(await source.CountAsync(a => a.Status == AssignmentStatus.Published, ct),
            await source.SelectMany(a => a.Submissions).CountAsync(s => s.Status == AssignmentSubmissionStatus.Submitted, ct),
            await source.SelectMany(a => a.Assignees).Select(m => m.UserId).Distinct().CountAsync(ct));
        return await PageAsync(source.OrderByDescending(a => a.CreatedAtUtc).ThenBy(a => a.Id), query, managed, stats, ct);
    }

    private async Task<AssignmentPage> PageAsync(IQueryable<Assignment> source, AssignmentQuery query,
        Guid[] managed, AssignmentStats? stats, CancellationToken ct)
    {
        var total = await source.CountAsync(ct);
        var page = source.Skip((query.Page - 1) * query.PageSize).Take(query.PageSize);
        return new(await ProjectAsync(page, managed, ct), total, query.Page, query.PageSize, stats);
    }
}
