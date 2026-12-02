using System.Net;
using System.Net.Http.Json;
using GdscSharingPlatform.Application.Common.Security;
using GdscSharingPlatform.Application.Features.Sharing;
using GdscSharingPlatform.Domain.Enums;
using GdscSharingPlatform.Infrastructure.Identity;
using GdscSharingPlatform.Infrastructure.Persistence;
using Microsoft.AspNetCore.Identity;
using Microsoft.EntityFrameworkCore;
using Microsoft.Extensions.DependencyInjection;

namespace GdscSharingPlatform.IntegrationTests.Sharing;

public sealed partial class SharingEndpointsTests
{
    [Fact]
    public async Task Reports_MemberReportsOnce_AdminIsNotifiedListsAndHandles_MemberCannotList()
    {
        var id = await PublishedSocialContent();
        var adminId = Guid.NewGuid();
        using (var scope = _factory.Services.CreateScope())
        {
            // Admin recipients come from stored Identity roles, not from the caller's token.
            var db = scope.ServiceProvider.GetRequiredService<ApplicationDbContext>();
            var role = new IdentityRole<Guid> { Id = Guid.NewGuid(), Name = RoleNames.Admin, NormalizedName = "ADMIN" };
            db.AddRange(new ApplicationUser { Id = adminId, FullName = "Moderator", Email = "moderator@test.local" }, role,
                new IdentityUserRole<Guid> { UserId = adminId, RoleId = role.Id });
            await db.SaveChangesAsync();
        }
        var path = $"/api/sharing/contents/{id}/reports";
        var request = new CreateContentReportRequest(ContentReportReason.Spam, "Quảng cáo");

        Assert.Equal(HttpStatusCode.BadRequest, (await _owner.PostAsJsonAsync(path, request, Json)).StatusCode);
        Assert.Equal(HttpStatusCode.BadRequest, (await _other.PostAsJsonAsync(path,
            new CreateContentReportRequest(ContentReportReason.Other, " "), Json)).StatusCode);
        var report = await Read<ContentReportResponse>(await _other.PostAsJsonAsync(path, request, Json), HttpStatusCode.Created);
        Assert.Equal(ContentReportStatus.Open, report.Status);
        Assert.Equal(_otherId, report.ReporterUserId);
        Assert.Equal(HttpStatusCode.Conflict, (await _other.PostAsJsonAsync(path, request, Json)).StatusCode);

        using (var scope = _factory.Services.CreateScope())
        {
            var db = scope.ServiceProvider.GetRequiredService<ApplicationDbContext>();
            var notification = await db.Notifications.SingleAsync(x => x.Type == NotificationType.ContentReported);
            Assert.Equal(adminId, notification.RecipientUserId);
            Assert.Equal("/admin?tab=reports", notification.Route);
        }

        Assert.Equal(HttpStatusCode.Forbidden, (await _other.GetAsync("/api/admin/sharing/reports")).StatusCode);
        var open = await Read<SharingPage<ContentReportResponse>>(await _admin.GetAsync("/api/admin/sharing/reports?status=Open"));
        var listed = Assert.Single(open.Items);
        Assert.Equal("Sharing test", listed.ContentTitle);
        Assert.Equal("Quảng cáo", listed.Details);

        var handlePath = $"/api/admin/sharing/reports/{report.Id}/handle";
        Assert.Equal(HttpStatusCode.Forbidden, (await _other.PostAsJsonAsync(handlePath,
            new HandleContentReportRequest(ContentReportStatus.Resolved), Json)).StatusCode);
        Assert.Equal(HttpStatusCode.BadRequest, (await _admin.PostAsJsonAsync(handlePath,
            new HandleContentReportRequest(ContentReportStatus.Open), Json)).StatusCode);
        var handled = await Read<ContentReportResponse>(await _admin.PostAsJsonAsync(handlePath,
            new HandleContentReportRequest(ContentReportStatus.Resolved), Json));
        Assert.Equal(ContentReportStatus.Resolved, handled.Status);
        Assert.NotNull(handled.HandledAtUtc);
        Assert.Equal(HttpStatusCode.BadRequest, (await _admin.PostAsJsonAsync(handlePath,
            new HandleContentReportRequest(ContentReportStatus.Dismissed), Json)).StatusCode);
        Assert.Empty((await Read<SharingPage<ContentReportResponse>>(await _admin.GetAsync("/api/admin/sharing/reports?status=Open"))).Items);

        // A handled report no longer blocks a new one.
        await Read<ContentReportResponse>(await _other.PostAsJsonAsync(path, request, Json), HttpStatusCode.Created);
    }

    [Fact]
    public async Task Reports_DraftContentCannotBeReported()
    {
        var content = await Read<ContentResponse>(await _owner.PostAsJsonAsync("/api/sharing/contents", Content("draft-report"), Json), HttpStatusCode.Created);
        Assert.Equal(HttpStatusCode.NotFound, (await _admin.PostAsJsonAsync($"/api/sharing/contents/{content.Content.Id}/reports",
            new CreateContentReportRequest(ContentReportReason.Spam, null), Json)).StatusCode);
    }
}
