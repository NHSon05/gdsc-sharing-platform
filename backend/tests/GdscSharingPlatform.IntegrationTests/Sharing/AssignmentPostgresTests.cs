using GdscSharingPlatform.Application.Common.Exceptions;
using GdscSharingPlatform.Domain.Assignments;
using GdscSharingPlatform.Domain.Departments;
using GdscSharingPlatform.Infrastructure.Services.Assignments;
using Microsoft.EntityFrameworkCore;
using Microsoft.Extensions.DependencyInjection;

namespace GdscSharingPlatform.IntegrationTests.Sharing;

public sealed partial class SharingPostgresTests
{
    private sealed class SubmissionReadBarrier : ReadBarrier
    {
        protected override bool Matches(string sql) => sql.Contains("gdsc.\"AssignmentSubmissions\"") && sql.StartsWith("SELECT");
    }

    [PostgresFact]
    public async Task ConcurrentFirstSubmissions_OnlyOneCommits()
    {
        await using var db = Context();
        var d = new Department { Code = "API", Slug = "api", Name = "API" };
        var now = DateTimeOffset.UtcNow;
        var assignment = new Assignment(d.Id, "Build", null, now, _uid);
        assignment.ReplaceAssignees([_uid], _uid, now);
        assignment.Publish(_uid, now);
        db.AddRange(d, assignment);
        await db.SaveChangesAsync();
        await using var services = Services(new SubmissionReadBarrier());
        async Task<Exception?> Submit()
        {
            await using var scope = services.CreateAsyncScope();
            var service = ActivatorUtilities.CreateInstance<AssignmentService>(scope.ServiceProvider);
            return await Record.ExceptionAsync(() => service.SubmitAsync(assignment.Id, new(null, "https://example.org", null), null, default));
        }
        var results = await Task.WhenAll(Submit(), Submit());
        Assert.Single(results, r => r == null);
        Assert.IsType<ConflictException>(Assert.Single(results, r => r != null));
        Assert.Equal(1, await db.AssignmentSubmissions.CountAsync());
    }
}
