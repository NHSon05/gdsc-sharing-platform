using GdscSharingPlatform.Application.Common.Exceptions;
using GdscSharingPlatform.Application.Common.Security;
using GdscSharingPlatform.Application.Features.Sharing;
using GdscSharingPlatform.Domain.Enums;
using GdscSharingPlatform.Domain.Sharing;
using Microsoft.EntityFrameworkCore;

namespace GdscSharingPlatform.Infrastructure.Services.Sharing;

public sealed class ContentReportService(SharingOperations op, SocialOperations social) : IContentReportService
{
    public async Task<ContentReportResponse> CreateAsync(Guid contentId, CreateContentReportRequest request, CancellationToken ct)
    {
        await op.RequireReaderAsync(ct);
        await op.ValidateAsync(request, ct);
        var id = await op.WriteAsync(async () =>
        {
            var content = await social.PublishedAsync(contentId, ct);
            if (content.Authors.Any(a => a.UserId == op.UserId))
                throw new ApplicationValidationException("You cannot report your own content.");
            if (await op.Db.ContentReports.AnyAsync(x => x.SharingContentId == contentId
                    && x.ReporterUserId == op.UserId && x.Status == ContentReportStatus.Open, ct))
                throw new ConflictException("You have already reported this content.");
            var report = new ContentReport(contentId, op.UserId, request.Reason, request.Details);
            op.Db.ContentReports.Add(report);
            var admins = await op.Db.UserRoles
                .Where(ur => op.Db.Roles.Any(r => r.Id == ur.RoleId && r.Name == RoleNames.Admin))
                .Select(ur => ur.UserId).ToListAsync(ct);
            await social.NotifyAsync(admins, NotificationType.ContentReported, "ContentReport", report.Id,
                "Bài viết bị báo cáo", $"Bài viết \"{content.Title}\" vừa bị báo cáo.", "/admin?tab=reports", ct);
            op.Audit("Report", "Content", contentId, new { ReportId = report.Id, report.Reason });
            return report.Id;
        }, ct);
        return await GetAsync(id, ct);
    }

    public async Task<SharingPage<ContentReportResponse>> ListAsync(ContentReportQuery query, CancellationToken ct)
    {
        await op.RequireAdminAsync(ct);
        await op.ValidateAsync(query, ct);
        var source = op.Db.ContentReports.AsNoTracking();
        if (query.Status.HasValue) source = source.Where(x => x.Status == query.Status);
        var total = await source.CountAsync(ct);
        var items = await Project(source.OrderByDescending(x => x.CreatedAtUtc).ThenBy(x => x.Id)
            .Skip((query.Page - 1) * query.PageSize).Take(query.PageSize)).ToListAsync(ct);
        return new(items, total, query.Page, query.PageSize);
    }

    public async Task<ContentReportResponse> HandleAsync(Guid reportId, HandleContentReportRequest request, CancellationToken ct)
    {
        await op.RequireAdminAsync(ct);
        await op.ValidateAsync(request, ct);
        await op.WriteAsync(async () =>
        {
            var report = await op.Db.ContentReports.SingleOrDefaultAsync(x => x.Id == reportId, ct)
                ?? throw new NotFoundException("Report", reportId);
            SharingOperations.Transition(() => report.Handle(request.Status, op.UserId));
            op.Audit(request.Status.ToString(), "ContentReport", reportId);
            return true;
        }, ct);
        return await GetAsync(reportId, ct);
    }

    private async Task<ContentReportResponse> GetAsync(Guid id, CancellationToken ct) =>
        await Project(op.Db.ContentReports.AsNoTracking().Where(x => x.Id == id)).SingleOrDefaultAsync(ct)
            ?? throw new NotFoundException("Report", id);

    private IQueryable<ContentReportResponse> Project(IQueryable<ContentReport> source) =>
        from r in source
        join c in op.Db.SharingContents on r.SharingContentId equals c.Id
        join u in op.Db.Users on r.ReporterUserId equals u.Id
        select new ContentReportResponse(r.Id, c.Id, c.Title, c.Slug, c.Status, u.Id,
            !string.IsNullOrEmpty(u.DisplayName) ? u.DisplayName : u.FullName,
            r.Reason, r.Details, r.Status, r.CreatedAtUtc, r.HandledAtUtc, r.HandledByUserId);
}
