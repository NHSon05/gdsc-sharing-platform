using System.Net;
using System.Net.Http.Json;
using GdscSharingPlatform.Application.Features.Sharing;
using GdscSharingPlatform.Domain.Enums;

namespace GdscSharingPlatform.IntegrationTests.Sharing;

public sealed partial class SharingEndpointsTests
{
    private ScheduleRequest MemberSharing(double hours)
    {
        var start = DateTime.SpecifyKind(DateTime.UtcNow.AddDays(30), DateTimeKind.Unspecified);
        return Schedule([new(_ownerId, PresenterRole.Speaker)]) with
        {
            SharingType = SharingType.Sharing, Description = "Summary", TimeZoneId = "UTC",
            StartsAtLocal = start, EndsAtLocal = start.AddHours(hours),
            Details = new(null, "https://example.com/slides", null),
        };
    }

    [Fact]
    public async Task Member_CancelsOwnPublishedSchedule_ButNotOthers()
    {
        var schedule = await Read<ScheduleResponse>(
            await _owner.PostAsJsonAsync("/api/sharing/schedules?publish=true", MemberSharing(1), Json), HttpStatusCode.Created);
        var path = $"/api/sharing/schedules/{schedule.Id}/cancel";

        Assert.Equal(HttpStatusCode.Forbidden,
            (await Mutate(_other, HttpMethod.Post, path, schedule.Version, new CancelScheduleRequest("not mine"))).StatusCode);
        var cancelled = await Read<ScheduleResponse>(
            await Mutate(_owner, HttpMethod.Post, path, schedule.Version, new CancelScheduleRequest("Wrong dates")));
        Assert.Equal(SharingScheduleStatus.Cancelled, cancelled.Status);
    }

    [Fact]
    public async Task Schedule_LongerThanMaxDuration_IsRejected()
    {
        Assert.Equal(HttpStatusCode.BadRequest,
            (await _owner.PostAsJsonAsync("/api/sharing/schedules?publish=true", MemberSharing(25), Json)).StatusCode);
    }
}
