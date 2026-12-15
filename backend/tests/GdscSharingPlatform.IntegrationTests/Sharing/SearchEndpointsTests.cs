using System.Net;
using GdscSharingPlatform.Application.Features.Memberships.Models;
using GdscSharingPlatform.Application.Features.Search;
using GdscSharingPlatform.Domain.Enums;
using GdscSharingPlatform.Domain.Memberships;
using GdscSharingPlatform.Domain.Sharing;
using GdscSharingPlatform.Infrastructure.Persistence;
using Microsoft.Extensions.DependencyInjection;

namespace GdscSharingPlatform.IntegrationTests.Sharing;

public sealed partial class SharingEndpointsTests
{
    [Fact]
    public async Task Search_RequiresAuthenticationAndBoundedQuery()
    {
        using var anonymous = _factory.CreateClient();
        Assert.Equal(HttpStatusCode.Unauthorized, (await anonymous.GetAsync("/api/v1/search?q=test")).StatusCode);
        foreach (var q in new[] { "", "%20a%20", new string('a', 101) })
            Assert.Equal(HttpStatusCode.BadRequest, (await _owner.GetAsync($"/api/v1/search?q={q}")).StatusCode);
    }

    [Fact]
    public async Task MemberDeepLink_FiltersBeforePagingAndIncludesMembersWithoutPositions()
    {
        using var scope = _factory.Services.CreateScope();
        var db = scope.ServiceProvider.GetRequiredService<ApplicationDbContext>();
        var generation = new ClubGeneration(27);
        db.AddRange(generation, new ClubMembership(_ownerId, generation.Id), new ClubMembership(_otherId, generation.Id));
        await db.SaveChangesAsync();
        var page = await Read<MemberDirectoryPage>(await _other.GetAsync($"/api/v1/member-directory?memberId={_ownerId}"));
        Assert.Equal(1, page.TotalCount);
        Assert.Equal(_ownerId, Assert.Single(page.Items).Id);
    }

    [SharingPostgresTests.PostgresFact]
    public async Task Search_RanksVisibleResultsAcrossAllGroupsAndEscapesWildcards()
    {
        using var scope = _factory.Services.CreateScope();
        var db = scope.ServiceProvider.GetRequiredService<ApplicationDbContext>();
        var generation = new ClubGeneration(27);
        var owner = await db.Users.FindAsync(_ownerId);
        owner!.DisplayName = "Nguyễn Đăng";
        var reader = await db.Users.FindAsync(_otherId);
        reader!.DisplayName = "Đăng without membership";
        db.AddRange(generation, new ClubMembership(_ownerId, generation.Id));
        var blog = new SharingContent("Đăng", "dang", "Summary", "Content", _ownerId);
        blog.Publish(_ownerId);
        db.AddRange(blog, new SharingContent("Đăng draft", "draft", "Summary", "Content", _ownerId));
        for (var i = 0; i < 5; i++)
        {
            var other = new SharingContent($"Đăng bài {i}", $"blog-{i}", "Summary", "Content", _ownerId);
            other.Publish(_ownerId);
            db.Add(other);
        }

        SharingSchedule ScheduleAt(int day, SharingType type, AudienceScope audience)
        {
            var start = new DateTimeOffset(2026, 11, day, 9, 0, 0, TimeSpan.Zero);
            var schedule = new SharingSchedule($"Đăng {day}", type, DeliveryMode.Online, start, start.AddHours(1),
                "UTC", audience, _ownerId, meetingUrl: "https://example.com");
            schedule.Presenters.Add(new(schedule.Id, _ownerId, PresenterRole.Speaker, 0));
            schedule.Publish(_ownerId);
            return schedule;
        }
        var talk = ScheduleAt(1, SharingType.TechTalk, AudienceScope.AllMembers);
        var meeting = ScheduleAt(2, SharingType.Event, AudienceScope.AllMembers);
        var restricted = ScheduleAt(3, SharingType.Event, AudienceScope.SelectedAudience);
        var cancelled = ScheduleAt(4, SharingType.Event, AudienceScope.AllMembers);
        cancelled.Cancel("Cancelled", _ownerId);
        db.AddRange(talk, meeting, restricted, cancelled);
        await db.SaveChangesAsync();

        var hits = await Read<SearchResult[]>(await _other.GetAsync("/api/v1/search?q=DANG"));
        Assert.Equal(_ownerId, Assert.Single(hits, x => x.Kind == "member").Id);
        Assert.Equal(talk.Id, Assert.Single(hits, x => x.Kind == "sharing").Id);
        Assert.Equal(meeting.Id, Assert.Single(hits, x => x.Kind == "event").Id);
        var blogs = hits.Where(x => x.Kind == "blog").ToArray();
        Assert.Equal(4, blogs.Length);
        Assert.Equal(blog.Slug, blogs[0].Slug);
        Assert.Empty(await Read<SearchResult[]>(await _other.GetAsync("/api/v1/search?q=%25_")));
    }
}
