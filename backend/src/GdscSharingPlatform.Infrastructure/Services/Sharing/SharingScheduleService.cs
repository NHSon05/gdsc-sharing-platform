using GdscSharingPlatform.Application.Common.Exceptions;
using GdscSharingPlatform.Application.Features.Sharing;
using GdscSharingPlatform.Domain.Enums;
using GdscSharingPlatform.Domain.Sharing;
using Microsoft.EntityFrameworkCore;

namespace GdscSharingPlatform.Infrastructure.Services.Sharing;

public sealed class SharingScheduleService(SharingOperations op, SocialOperations social) : ISharingScheduleService
{
    public async Task<SharingPage<ScheduleResponse>> ListAsync(ScheduleQuery query, bool mine, bool admin, CancellationToken ct)
    {
        if (admin) await op.RequireAdminAsync(ct); else await op.RequireReaderAsync(ct);
        await op.ValidateAsync(query, ct);
        var source = op.VisibleSchedules().AsNoTracking();
        var uid = op.UserId;
        if (mine) source = source.Where(x => x.CreatedByUserId == uid || x.Presenters.Any(p => p.UserId == uid));
        if (query.From.HasValue) { var from = query.From.Value.ToUniversalTime(); source = source.Where(x => x.EndsAtUtc > from); }
        if (query.To.HasValue) { var to = query.To.Value.ToUniversalTime(); source = source.Where(x => x.StartsAtUtc < to); }
        if (query.Status.HasValue) source = source.Where(x => x.Status == query.Status);
        if (query.DeliveryMode.HasValue) source = source.Where(x => x.DeliveryMode == query.DeliveryMode);
        if (query.SharingType.HasValue) source = source.Where(x => x.SharingType == query.SharingType);
        if (query.PresenterId.HasValue) source = source.Where(x => x.Presenters.Any(p => p.UserId == query.PresenterId));
        var count = await source.CountAsync(ct);
        return new(await Project(source.OrderBy(x => x.StartsAtUtc).ThenBy(x => x.Id)
            .Skip((query.Page - 1) * query.PageSize).Take(query.PageSize)).ToListAsync(ct), count, query.Page, query.PageSize);
    }

    public async Task<ScheduleResponse> GetAsync(Guid id, bool admin, CancellationToken ct)
    {
        if (admin) await op.RequireAdminAsync(ct); else await op.RequireReaderAsync(ct);
        return await Project(op.VisibleSchedules().AsNoTracking().Where(x => x.Id == id)).SingleOrDefaultAsync(ct)
            ?? throw new NotFoundException("Schedule", id);
    }

    private IQueryable<ScheduleResponse> Project(IQueryable<SharingSchedule> source)
    {
        var uid = op.UserId;
        var admin = op.IsAdmin;
        var audienceIds = op.AudienceSchedules(uid).Select(x => x.Id);
        return source.Select(x => new ScheduleResponse(x.Id, x.Title, x.Description, x.SharingType, x.DeliveryMode,
            x.StartsAtUtc, x.EndsAtUtc, x.TimeZoneId, x.Location,
            admin || x.Presenters.Any(p => p.UserId == uid)
                || (x.Status != SharingScheduleStatus.Draft && audienceIds.Contains(x.Id))
                ? x.MeetingUrl : null,
            x.Status, x.AudienceScope, x.CancellationReason, x.CreatedByUserId, x.Version,
            x.Presenters.OrderBy(p => p.SortOrder).ThenBy(p => p.Id).Select(p => new PresenterResponse(p.UserId,
                op.Db.Users.Where(u => u.Id == p.UserId).Select(u => !string.IsNullOrEmpty(u.DisplayName) ? u.DisplayName : u.FullName).First(), p.PresenterRole, p.SortOrder)).ToList(),
            x.Contents.Where(c => admin || c.Content.Status == SharingContentStatus.Published
                || c.Content.Authors.Any(a => a.UserId == uid && (a.AuthorRole == SharingAuthorRole.Owner || c.Content.Status != SharingContentStatus.Draft)))
                .OrderBy(c => c.SortOrder).Select(c => new ContentReference(c.SharingContentId, c.Content.Title, c.Content.Slug, c.SortOrder)).ToList(),
            x.AudienceGenerations.Select(a => a.ClubGenerationId).ToList(), x.AudienceDepartments.Select(a => a.DepartmentId).ToList(),
            x.AudienceRoles.Select(a => a.ClubRoleId).ToList(), x.CoverImageUrl, x.ResourceUrl, x.RegistrationUrl));
    }

    public async Task<ScheduleResponse> CreateAsync(ScheduleRequest request, CancellationToken ct, bool publish = false)
    {
        // Members publish their own Sharing/Event posts directly; MemberPresenters keeps them as the only Speaker.
        await op.RequireReaderAsync(ct);
        await op.ValidateAsync(request, ct);
        var start = SharingRules.ToUtc(request.StartsAtLocal, request.TimeZoneId);
        var end = SharingRules.ToUtc(request.EndsAtLocal, request.TimeZoneId, "endsAtLocal");
        var id = await op.WriteAsync(async () =>
        {
            var schedule = new SharingSchedule(request.Title, request.SharingType, request.DeliveryMode, start, end,
                request.TimeZoneId, request.AudienceScope, op.UserId, request.Location, request.MeetingUrl);
            schedule.SetDescription(request.Description);
            SetScheduleDetails(schedule, request.Details);
            ValidateComposerDetails(schedule);
            op.Db.Add(schedule);
            var presenters = publish && request.Presenters.Count == 0
                ? [new PresenterRequest(op.UserId, PresenterRole.Speaker)]
                : MemberPresenters(request.Presenters);
            await ReplacePresentersAsync(schedule, presenters, ct);
            await ReplaceContentsAsync(schedule, request.ContentIds, ct);
            await ReplaceAudienceAsync(schedule, new(request.AudienceScope, request.GenerationIds, request.DepartmentIds, request.ClubRoleIds), ct);
            if (publish)
            {
                await EnsurePublishableAsync(schedule, ct, true);
                SharingOperations.Transition(() => schedule.Publish(op.UserId));
                op.Audit("Publish", "Schedule", schedule.Id, new { schedule.Version });
            }
            await CheckOverlapAsync(schedule, ct);
            op.Audit("Create", "Schedule", schedule.Id);
            return schedule.Id;
        }, ct);
        return await GetAsync(id, false, ct);
    }

    public async Task<ScheduleResponse> UpdateAsync(Guid id, ScheduleRequest request, long version, CancellationToken ct)
    {
        await op.RequireReaderAsync(ct); await op.ValidateAsync(request, ct);
        var start = SharingRules.ToUtc(request.StartsAtLocal, request.TimeZoneId);
        var end = SharingRules.ToUtc(request.EndsAtLocal, request.TimeZoneId, "endsAtLocal");
        await op.WriteAsync(async () =>
        {
            var schedule = await FindAsync(id, version, ct);
            RequireManage(schedule);
            EnsureMutable(schedule);
            var notify = schedule.Status == SharingScheduleStatus.Scheduled
                && (schedule.StartsAtUtc != start || schedule.EndsAtUtc != end || schedule.TimeZoneId != request.TimeZoneId
                    || schedule.Location != request.Location?.Trim() || schedule.MeetingUrl != request.MeetingUrl?.Trim()
                    || schedule.DeliveryMode != request.DeliveryMode);
            // Admin assignment is authoritative, including on schedules originally created by a Member.
            if (!op.IsAdmin)
            {
                var requested = request.Presenters.Count == 0
                    ? new[] { new PresenterRequest(op.UserId, PresenterRole.Speaker) } : request.Presenters;
                if (!schedule.Presenters.Select(p => (p.UserId, p.PresenterRole, p.SortOrder)).ToHashSet()
                    .SetEquals(requested.Select(p => (p.UserId, p.Role, p.SortOrder))))
                    throw new ForbiddenAccessException("Only Admin can change presenter assignments.");
            }
            SharingOperations.Transition(() => schedule.Update(request.Title, request.SharingType, request.DeliveryMode,
                start, end, request.TimeZoneId, request.AudienceScope, op.UserId, request.Location, request.MeetingUrl));
            schedule.SetDescription(request.Description);
            SetScheduleDetails(schedule, request.Details);
            ValidateComposerDetails(schedule);
            if (op.IsAdmin) await ReplacePresentersAsync(schedule, request.Presenters, ct);
            await ReplaceContentsAsync(schedule, request.ContentIds, ct);
            await ReplaceAudienceAsync(schedule, new(request.AudienceScope, request.GenerationIds, request.DepartmentIds, request.ClubRoleIds), ct);
            await EnsurePublishableAsync(schedule, ct);
            await CheckOverlapAsync(schedule, ct);
            op.Audit("Update", "Schedule", id, new { schedule.Version, schedule.StartsAtUtc, schedule.EndsAtUtc });
            if (notify) await social.NotifyScheduleAsync(schedule, false, ct);
            return true;
        }, ct);
        return await GetAsync(id, false, ct);
    }

    public async Task<ScheduleResponse> SetPresentersAsync(Guid id, PresentersRequest request, long version, CancellationToken ct)
    {
        await op.RequireAdminAsync(ct); await op.ValidateAsync(request, ct);
        await op.WriteAsync(async () =>
        {
            var schedule = await FindAsync(id, version, ct);
            EnsureMutable(schedule);
            await ReplacePresentersAsync(schedule, request.Presenters, ct);
            await EnsurePublishableAsync(schedule, ct);
            await CheckOverlapAsync(schedule, ct);
            schedule.Touch(op.UserId);
            return true;
        }, ct);
        return await GetAsync(id, true, ct);
    }
    public async Task<ScheduleResponse> SetContentsAsync(Guid id, ScheduleContentsRequest request, long version, CancellationToken ct)
    {
        await op.RequireAdminAsync(ct); await op.ValidateAsync(request, ct);
        await op.WriteAsync(async () =>
        {
            var schedule = await FindAsync(id, version, ct); EnsureMutable(schedule);
            await ReplaceContentsAsync(schedule, request.ContentIds, ct); schedule.Touch(op.UserId); return true;
        }, ct);
        return await GetAsync(id, true, ct);
    }
    public async Task<ScheduleResponse> SetAudienceAsync(Guid id, AudienceRequest request, long version, CancellationToken ct)
    {
        await op.RequireAdminAsync(ct); await op.ValidateAsync(request, ct);
        await op.WriteAsync(async () =>
        {
            var schedule = await FindAsync(id, version, ct); EnsureMutable(schedule);
            await ReplaceAudienceAsync(schedule, request, ct); schedule.Touch(op.UserId); return true;
        }, ct);
        return await GetAsync(id, true, ct);
    }
    public async Task<ScheduleResponse> TransitionAsync(Guid id, ScheduleAction action, long version, string? reason, CancellationToken ct)
    {
        // Members publish their own schedules, so they may also cancel them; FindAsync enforces creator-or-Admin.
        if (action == ScheduleAction.Cancel) await op.RequireReaderAsync(ct); else await op.RequireAdminAsync(ct);
        if (action == ScheduleAction.Cancel) await op.ValidateAsync(new CancelScheduleRequest(reason!), ct);
        await op.WriteAsync(async () =>
        {
            var schedule = await FindAsync(id, version, ct);
            if (action is ScheduleAction.Publish or ScheduleAction.Start)
            {
                await EnsurePublishableAsync(schedule, ct, true);
                await CheckOverlapAsync(schedule, ct);
            }
            SharingOperations.Transition(() =>
            {
                switch (action)
                {
                    case ScheduleAction.Publish: schedule.Publish(op.UserId); break;
                    case ScheduleAction.Start: schedule.Start(op.UserId); break;
                    case ScheduleAction.Complete: schedule.Complete(op.UserId); break;
                    case ScheduleAction.Cancel: schedule.Cancel(reason!, op.UserId); break;
                    default: throw new ApplicationValidationException("Unknown schedule action.");
                }
            });
            op.Audit(action.ToString(), "Schedule", id, new { schedule.Version });
            if (action == ScheduleAction.Cancel) await social.NotifyScheduleAsync(schedule, true, ct);
            return true;
        }, ct);
        return await GetAsync(id, op.IsAdmin, ct);
    }
    public async Task DeleteAsync(Guid id, long version, CancellationToken ct)
    {
        await op.RequireAdminAsync(ct);
        await op.WriteAsync(async () =>
        {
            var schedule = await FindAsync(id, version, ct);
            if (schedule.Status != SharingScheduleStatus.Draft) throw new ApplicationValidationException("Only Draft schedules can be deleted.");
            op.Db.RemoveRange(schedule.Presenters); op.Db.RemoveRange(schedule.Contents);
            op.Db.RemoveRange(schedule.AudienceGenerations); op.Db.RemoveRange(schedule.AudienceDepartments);
            op.Db.RemoveRange(schedule.AudienceRoles);
            op.Db.Remove(schedule); op.Audit("Delete", "Schedule", id); return true;
        }, ct);
    }
    private async Task<SharingSchedule> FindAsync(Guid id, long version, CancellationToken ct)
    {
        var schedule = await op.Db.SharingSchedules.Include(x => x.Presenters).Include(x => x.Contents)
            .Include(x => x.AudienceGenerations).Include(x => x.AudienceDepartments).Include(x => x.AudienceRoles).AsSplitQuery()
            .SingleOrDefaultAsync(x => x.Id == id, ct) ?? throw new NotFoundException("Schedule", id);
        RequireManage(schedule);
        SharingOperations.CheckVersion(schedule.Version, version);
        return schedule;
    }
    private void RequireManage(SharingSchedule schedule)
    { if (!op.IsAdmin && schedule.CreatedByUserId != op.UserId) throw new ForbiddenAccessException(); }
    private static void EnsureMutable(SharingSchedule schedule)
    {
        if (schedule.Status is SharingScheduleStatus.Completed or SharingScheduleStatus.Cancelled)
            throw new ApplicationValidationException("Completed and Cancelled schedules retain their history and cannot be edited.");
    }
    private IReadOnlyList<PresenterRequest> MemberPresenters(IReadOnlyList<PresenterRequest> requested)
    {
        if (op.IsAdmin) return requested;
        if (requested.Any(x => x.UserId != op.UserId || x.Role != PresenterRole.Speaker || x.SortOrder != 0) || requested.Count > 1)
            throw new ForbiddenAccessException("Member schedules are assigned to the creator as Speaker.");
        return [new(op.UserId, PresenterRole.Speaker)];
    }
    private async Task ReplacePresentersAsync(SharingSchedule schedule, IReadOnlyList<PresenterRequest> requested, CancellationToken ct)
    {
        var ids = requested.Select(x => x.UserId).Distinct().ToArray();
        if (await op.Db.Users.CountAsync(x => ids.Contains(x.Id) && x.Status == UserStatus.Active && !x.IsDeleted, ct) != ids.Length)
            throw new ApplicationValidationException("presenters", "Choose active presenters.");
        // Preserve existing rows to avoid unique-key insertion/deletion ordering conflicts.
        foreach (var old in schedule.Presenters.Where(p => !requested.Any(r => r.UserId == p.UserId && r.Role == p.PresenterRole)).ToArray())
        { schedule.Presenters.Remove(old); op.Db.Remove(old); }
        foreach (var r in requested)
        {
            var existing = schedule.Presenters.SingleOrDefault(p => p.UserId == r.UserId && p.PresenterRole == r.Role);
            if (existing is null)
            {
                var presenter = new SharingSchedulePresenter(schedule.Id, r.UserId, r.Role, r.SortOrder);
                schedule.Presenters.Add(presenter); op.Db.Add(presenter);
            }
            else existing.Reorder(r.SortOrder);
        }
        op.Audit("SetPresenters", "Schedule", schedule.Id, new { UserIds = ids });
    }
    private async Task ReplaceContentsAsync(SharingSchedule schedule, IReadOnlyList<Guid> ids, CancellationToken ct)
    {
        if (await op.VisibleContents().CountAsync(x => ids.Contains(x.Id), ct) != ids.Count)
            throw new ApplicationValidationException("contentIds", "Choose content you are allowed to read.");
        foreach (var old in schedule.Contents.Where(c => !ids.Contains(c.SharingContentId)).ToArray())
        { schedule.Contents.Remove(old); op.Db.Remove(old); }
        for (var i = 0; i < ids.Count; i++)
        {
            var existing = schedule.Contents.SingleOrDefault(c => c.SharingContentId == ids[i]);
            if (existing is null)
            {
                var link = new SharingScheduleContent(schedule.Id, ids[i], i);
                schedule.Contents.Add(link); op.Db.Add(link);
            }
            else existing.Reorder(i);
        }
        op.Audit("SetContents", "Schedule", schedule.Id, new { ContentIds = ids });
    }
    private static void SetScheduleDetails(SharingSchedule schedule, ScheduleDetailsRequest? details)
    {
        if (details is not null)
            schedule.SetDetails(details.CoverImageUrl, details.ResourceUrl, details.RegistrationUrl);
    }

    private static void ValidateComposerDetails(SharingSchedule schedule)
    {
        if (schedule.SharingType is SharingType.Sharing or SharingType.Event && string.IsNullOrWhiteSpace(schedule.Description))
            throw new ApplicationValidationException("description", "Enter a summary for this schedule.");
        if (schedule.SharingType is SharingType.Sharing && !SharingRules.HttpUrl(schedule.ResourceUrl))
            throw new ApplicationValidationException("resourceUrl", "Enter a valid HTTP(S) resource link.");
    }

    private async Task ReplaceAudienceAsync(SharingSchedule schedule, AudienceRequest request, CancellationToken ct)
    {
        var roleIds = request.ClubRoleIds ?? [];
        if (await op.Db.ClubGenerations.CountAsync(x => request.GenerationIds.Contains(x.Id) && x.IsActive, ct) != request.GenerationIds.Count
            || await op.Db.Departments.CountAsync(x => request.DepartmentIds.Contains(x.Id) && x.IsActive && !x.IsDeleted, ct) != request.DepartmentIds.Count
            || await op.Db.ClubRoles.CountAsync(x => roleIds.Contains(x.Id) && x.IsActive, ct) != roleIds.Count)
            throw new ApplicationValidationException("audience", "Choose active generations, departments and club roles.");
        foreach (var old in schedule.AudienceGenerations.Where(a => !request.GenerationIds.Contains(a.ClubGenerationId)).ToArray())
        { schedule.AudienceGenerations.Remove(old); op.Db.Remove(old); }
        foreach (var id in request.GenerationIds.Where(id => !schedule.AudienceGenerations.Any(a => a.ClubGenerationId == id)))
        {
            var target = new SharingScheduleAudienceGeneration(schedule.Id, id);
            schedule.AudienceGenerations.Add(target); op.Db.Add(target);
        }
        foreach (var old in schedule.AudienceDepartments.Where(a => !request.DepartmentIds.Contains(a.DepartmentId)).ToArray())
        { schedule.AudienceDepartments.Remove(old); op.Db.Remove(old); }
        foreach (var id in request.DepartmentIds.Where(id => !schedule.AudienceDepartments.Any(a => a.DepartmentId == id)))
        {
            var target = new SharingScheduleAudienceDepartment(schedule.Id, id);
            schedule.AudienceDepartments.Add(target); op.Db.Add(target);
        }
        foreach (var old in schedule.AudienceRoles.Where(a => !roleIds.Contains(a.ClubRoleId)).ToArray())
        {
            schedule.AudienceRoles.Remove(old);
            op.Db.Remove(old);
        }
        foreach (var id in roleIds.Where(id => !schedule.AudienceRoles.Any(a => a.ClubRoleId == id)))
        {
            var role = new SharingScheduleAudienceRole(schedule.Id, id);
            schedule.AudienceRoles.Add(role);
            op.Db.Add(role);
        }
        schedule.SetAudienceScope(request.AudienceScope);
        op.Audit("SetAudience", "Schedule", schedule.Id, new { request.AudienceScope, request.GenerationIds, request.DepartmentIds, ClubRoleIds = roleIds });
    }
    private async Task EnsurePublishableAsync(SharingSchedule schedule, CancellationToken ct, bool force = false)
    {
        if (!force && schedule.Status is not (SharingScheduleStatus.Scheduled or SharingScheduleStatus.Ongoing)) return;
        var ids = schedule.Presenters.Select(p => p.UserId).Distinct().ToArray();
        if (ids.Length == 0 || !await op.Db.Users.AnyAsync(x => ids.Contains(x.Id) && x.Status == UserStatus.Active && !x.IsDeleted, ct))
            throw new ApplicationValidationException("presenters", "A published schedule needs an active Presenter.");
        if (schedule.AudienceScope == AudienceScope.SelectedAudience && schedule.AudienceGenerations.Count + schedule.AudienceDepartments.Count + schedule.AudienceRoles.Count == 0)
            throw new ApplicationValidationException("audience", "Select at least one audience group.");
    }
    private async Task CheckOverlapAsync(SharingSchedule schedule, CancellationToken ct)
    {
        var ids = schedule.Presenters.Select(p => p.UserId).Distinct().ToArray();
        var conflict = await op.Db.SharingSchedules.AsNoTracking().Where(x => x.Id != schedule.Id
            && (x.Status == SharingScheduleStatus.Scheduled || x.Status == SharingScheduleStatus.Ongoing)
            && x.StartsAtUtc < schedule.EndsAtUtc && x.EndsAtUtc > schedule.StartsAtUtc
            && x.Presenters.Any(p => ids.Contains(p.UserId)))
            .OrderBy(x => x.StartsAtUtc).Select(x => x.Title).FirstOrDefaultAsync(ct);
        if (conflict is not null)
            throw new ConflictException($"A presenter already has \"{conflict}\" during this time. Choose another time or cancel that session.");
    }
}
