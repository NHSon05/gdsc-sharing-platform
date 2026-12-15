using System.Net;
using System.Net.Http.Json;
using System.Text.Json;
using GdscSharingPlatform.Application.Features.Assignments;
using GdscSharingPlatform.Domain.Enums;
using GdscSharingPlatform.Domain.Memberships;
using GdscSharingPlatform.Domain.Roadmaps;
using GdscSharingPlatform.Domain.Sharing;
using GdscSharingPlatform.Infrastructure.Persistence;
using Microsoft.EntityFrameworkCore;
using Microsoft.Extensions.DependencyInjection;

namespace GdscSharingPlatform.IntegrationTests.Sharing;

public sealed partial class SharingEndpointsTests
{
    private const string Assignments = "/api/v1/assignments";
    private const string Managed = Assignments + "/managed";
    private const string Departments = Managed + "/departments";

    private async Task<(Guid A, Guid B, Guid Node)> AssignmentSetup()
    {
        using var scope = _factory.Services.CreateScope();
        var db = scope.ServiceProvider.GetRequiredService<ApplicationDbContext>();
        var departments = await db.Departments.OrderBy(x => x.Slug).Select(x => x.Id).Take(2).ToListAsync();
        var roles = await db.ClubRoles.ToDictionaryAsync(x => x.Code);
        var generation = new ClubGeneration(27);
        var membership = new ClubMembership(_ownerId, generation.Id);
        var a = new DepartmentMembership(membership.Id, departments[0]);
        var b = new DepartmentMembership(membership.Id, departments[1]);
        var category = new RoadmapCategory("Assignments", "assignment-test");
        var roadmap = new Roadmap(category.Id, "Test", "assignment-test", "Test", RoadmapLevel.Beginner, _ownerId);
        var node = new RoadmapNode(roadmap.Id, "REST", "rest");
        db.AddRange(generation, membership, a, b, category, roadmap, node,
            new RoleAssignment(a.Id, roles[SystemClubRoles.Lead].Id),
            new RoleAssignment(b.Id, roles[SystemClubRoles.SubLead].Id));
        await db.SaveChangesAsync();
        return (a.DepartmentId, b.DepartmentId, node.Id);
    }

    private CreateAssignmentRequest Work(Guid departmentId, Guid? node = null) =>
        new(departmentId, "REST API", DateTimeOffset.UtcNow.AddDays(1), [_ownerId], node, "Use HTTP.");

    [Fact]
    public async Task AssignmentRolesAndGrants_AreScopedAndRevokedImmediately()
    {
        var (a, b, _) = await AssignmentSetup();
        Assert.Empty(await Read<AssignmentDepartment[]>(await _other.GetAsync(Departments)));
        Assert.Empty((await Read<AssignmentPage>(await _other.GetAsync(Assignments + "/mine?page=1&state=todo"))).Items);
        Assert.Equal(HttpStatusCode.Forbidden, (await _other.GetAsync(Managed)).StatusCode);
        Assert.Equal(HttpStatusCode.Forbidden, (await _other.PostAsJsonAsync(Assignments, Work(a))).StatusCode);
        Assert.Equal(2, (await Read<AssignmentDepartment[]>(await _owner.GetAsync(Departments))).Length);
        Assert.Single(await Read<AssignmentUser[]>(await _owner.GetAsync($"{Departments}/{a}/members")));
        var grant = $"{Departments}/{b}/assigners/{_otherId}";
        Assert.Equal(HttpStatusCode.NoContent, (await _owner.PutAsync(grant, null)).StatusCode);
        Assert.Equal(b, Assert.Single(await Read<AssignmentDepartment[]>(await _other.GetAsync(Departments))).Id);
        Assert.Equal(HttpStatusCode.Forbidden, (await _other.PutAsync($"{Departments}/{b}/assigners/{_ownerId}", null)).StatusCode);
        Assert.Equal(HttpStatusCode.Forbidden, (await _other.DeleteAsync(grant)).StatusCode);
        var draft = await Read<AssignmentResponse>(await _other.PostAsJsonAsync(Assignments, Work(b)), HttpStatusCode.Created);
        Assert.Equal(HttpStatusCode.Forbidden, (await Mutate(_other, HttpMethod.Patch,
            $"{Assignments}/{draft.Id}", draft.Version, new { departmentId = a })).StatusCode);
        Assert.Equal(HttpStatusCode.NoContent, (await _owner.DeleteAsync(grant)).StatusCode);
        Assert.Empty(await Read<AssignmentDepartment[]>(await _other.GetAsync(Departments)));
        // An Admin can grant and revoke in any department.
        Assert.Equal(HttpStatusCode.NoContent, (await _admin.PutAsync(grant, null)).StatusCode);
        Assert.Equal(b, Assert.Single(await Read<AssignmentDepartment[]>(await _other.GetAsync(Departments))).Id);
        Assert.Equal(HttpStatusCode.NoContent, (await _admin.DeleteAsync(grant)).StatusCode);
        Assert.Empty(await Read<AssignmentDepartment[]>(await _other.GetAsync(Departments)));

        using var scope = _factory.Services.CreateScope();
        var db = scope.ServiceProvider.GetRequiredService<ApplicationDbContext>();
        (await db.RoleAssignments.SingleAsync(r => r.DepartmentMembership.DepartmentId == b)).End();
        await db.SaveChangesAsync();
        Assert.Equal(a, Assert.Single(await Read<AssignmentDepartment[]>(await _owner.GetAsync(Departments))).Id);
        Assert.Equal(HttpStatusCode.Forbidden, (await Mutate(_owner, HttpMethod.Delete,
            $"{Assignments}/{draft.Id}", draft.Version)).StatusCode);
    }

    [Fact]
    public async Task AssignmentManagement_EnforcesScopeVersionsNodeAndDraftRules()
    {
        var (a, b, node) = await AssignmentSetup();
        var external = Work(a) with { AssigneeIds = [_otherId] };
        Assert.Equal(HttpStatusCode.BadRequest, (await _owner.PostAsJsonAsync(Assignments, external)).StatusCode);
        var adminDraft = await Read<AssignmentResponse>(await _admin.PostAsJsonAsync(Assignments, external), HttpStatusCode.Created);
        Assert.Equal(HttpStatusCode.NotFound, (await _other.GetAsync($"{Assignments}/{adminDraft.Id}")).StatusCode);
        Assert.Equal(HttpStatusCode.NoContent, (await Mutate(_admin, HttpMethod.Delete,
            $"{Assignments}/{adminDraft.Id}", adminDraft.Version)).StatusCode);
        var draft = await Read<AssignmentResponse>(await _owner.PostAsJsonAsync(Assignments, Work(b, node)), HttpStatusCode.Created);
        var path = $"{Assignments}/{draft.Id}";
        var edit = await Read<AssignmentResponse>(await Mutate(_owner, HttpMethod.Patch, path, draft.Version,
            new { title = "Updated", instructions = (string?)null }));
        Assert.Null(edit.Instructions);
        Assert.Equal(node, edit.RoadmapNode?.Id);
        Assert.Equal(HttpStatusCode.PreconditionFailed, (await Mutate(_owner, HttpMethod.Post, path + "/publish", draft.Version)).StatusCode);
        var published = await Read<AssignmentResponse>(await Mutate(_owner, HttpMethod.Post, path + "/publish", edit.Version));
        var nodePath = $"/api/v1/roadmaps/nodes/{node}/assignments";
        Assert.Equal(draft.Id, Assert.Single(await Read<AssignmentResponse[]>(await _owner.GetAsync(nodePath))).Id);
        Assert.Empty(await Read<AssignmentResponse[]>(await _other.GetAsync(nodePath)));
        Assert.Equal(HttpStatusCode.NotFound, (await _other.GetAsync(path)).StatusCode);
        Assert.Equal(HttpStatusCode.Forbidden, (await _other.PutAsJsonAsync(path + "/submission", new { url = "https://a.dev" })).StatusCode);
        var updated = await Read<AssignmentResponse>(await Mutate(_admin, HttpMethod.Put, path + "/assignees",
            published.Version, new { userIds = new[] { _ownerId, _otherId } }));
        Assert.Equal(2, updated.AssigneeCount);
        Assert.Equal(2, (await Read<AssignmentPage>(await _owner.GetAsync(Managed))).Stats?.Participants);
        Assert.Equal(HttpStatusCode.Conflict, (await Mutate(_owner, HttpMethod.Delete, path, updated.Version)).StatusCode);
        await Read<AssignmentResponse>(await Mutate(_owner, HttpMethod.Post, path + "/close", updated.Version));
        Assert.Empty(await Read<AssignmentResponse[]>(await _owner.GetAsync(nodePath)));
    }

    [Fact]
    public async Task AssignmentSubmission_ValidatesPostsAndSupportsReviewResubmitAndApproval()
    {
        var (a, _, _) = await AssignmentSetup();
        var draft = await Read<AssignmentResponse>(await _admin.PostAsJsonAsync(Assignments,
            Work(a) with { AssigneeIds = [_ownerId, _otherId] }), HttpStatusCode.Created);
        var path = $"{Assignments}/{draft.Id}";
        await Read<AssignmentResponse>(await Mutate(_admin, HttpMethod.Post, path + "/publish", draft.Version));
        var submit = path + "/submission";
        var review = $"{path}/submissions/{_ownerId}/review";
        using var scope = _factory.Services.CreateScope();
        var db = scope.ServiceProvider.GetRequiredService<ApplicationDbContext>();
        var unpublished = new SharingContent("Draft", "draft", "Summary", "Body", _ownerId);
        var foreign = new SharingContent("Other", "other", "Summary", "Body", _otherId);
        foreign.Publish(_otherId);
        db.AddRange(unpublished, foreign);
        await db.SaveChangesAsync();
        foreach (var post in new[] { unpublished, foreign })
            Assert.Equal(HttpStatusCode.BadRequest, (await _owner.PutAsJsonAsync(submit, new { sharingContentId = post.Id })).StatusCode);
        var first = await Read<SubmissionResponse>(await _owner.PutAsJsonAsync(submit, new { url = "https://example.org" }));
        var rows = await Read<SubmissionResponse[]>(await _admin.GetAsync(path + "/submissions"));
        Assert.Equal(2, rows.Length);
        Assert.Contains(rows, r => r.User.Id == _otherId && r.Status == "NotSubmitted");
        Assert.Single((await Read<AssignmentPage>(await _owner.GetAsync(Assignments + "/mine?state=submitted"))).Items);
        var changes = await Read<SubmissionResponse>(await Mutate(_admin, HttpMethod.Post, review, first.Version!.Value,
            new { decision = "RequestChanges", note = "Add tests" }));
        var item = Assert.Single((await Read<AssignmentPage>(await _owner.GetAsync(Assignments + "/mine?state=todo"))).Items);
        Assert.Equal("Add tests", item.MySubmission?.ReviewNote);
        var postId = await PublishedSocialContent();
        var second = await Read<SubmissionResponse>(await Mutate(_owner, HttpMethod.Put, submit,
            changes.Version!.Value, new { sharingContentId = postId }));
        Assert.Equal(postId, second.SharingContent?.Id);
        var approve = new { decision = "Approve" };
        var approved = await Read<SubmissionResponse>(await Mutate(_admin, HttpMethod.Post, review, second.Version!.Value, approve));
        Assert.Equal(HttpStatusCode.Conflict, (await Mutate(_admin, HttpMethod.Post, review, approved.Version!.Value, approve)).StatusCode);
        Assert.Single((await Read<AssignmentPage>(await _owner.GetAsync(Assignments + "/mine?state=approved"))).Items);
        Assert.Equal(2, await db.Notifications.CountAsync(x => x.Type == NotificationType.AssignmentAssigned));
        Assert.Equal(2, await db.Notifications.CountAsync(x => x.Type == NotificationType.SubmissionReviewed));
    }

    [Fact]
    public async Task AssignmentValidation_RejectsInvalidWorkAndPaging()
    {
        var (a, _, _) = await AssignmentSetup();
        Assert.Equal(HttpStatusCode.BadRequest, (await _owner.GetAsync(Managed + "?pageSize=101")).StatusCode);
        Assert.Equal(HttpStatusCode.BadRequest, (await _owner.GetAsync(Assignments + "/mine?state=invalid")).StatusCode);
        Assert.Equal(HttpStatusCode.BadRequest, (await _owner.PostAsJsonAsync(Assignments, Work(a) with { Title = " " })).StatusCode);
        var draft = await Read<AssignmentResponse>(await _owner.PostAsJsonAsync(Assignments, Work(a)), HttpStatusCode.Created);
        var path = $"{Assignments}/{draft.Id}";
        await Read<AssignmentResponse>(await Mutate(_owner, HttpMethod.Post, path + "/publish", draft.Version));
        foreach (var url in new[] { "", "ftp://host/file", "javascript:alert(1)" })
            Assert.Equal(HttpStatusCode.BadRequest, (await _owner.PutAsJsonAsync(path + "/submission", new { url })).StatusCode);
        foreach (var decision in new[] { "Accept", "RequestChanges" })
            Assert.Equal(HttpStatusCode.BadRequest, (await Mutate(_owner, HttpMethod.Post,
                $"{path}/submissions/{_ownerId}/review", 0, new { decision })).StatusCode);
    }

    [Fact]
    public async Task AssignmentEndpoints_AppearInOpenApi()
    {
        var paths = (await Read<JsonElement>(await _admin.GetAsync("/swagger/v1/swagger.json"))).GetProperty("paths");
        foreach (var (route, methods) in new Dictionary<string, string>
        {
            [""] = "post", ["/managed"] = "get", ["/managed/departments"] = "get", ["/mine"] = "get",
            ["/managed/departments/{departmentId}/members"] = "get",
            ["/managed/departments/{departmentId}/assigners/{userId}"] = "put delete",
            ["/{id}"] = "get patch delete", ["/{id}/assignees"] = "put", ["/{id}/submission"] = "put",
            ["/{id}/publish"] = "post", ["/{id}/close"] = "post", ["/{id}/submissions"] = "get",
            ["/{id}/submissions/{userId}/review"] = "post"
        })
            foreach (var method in methods.Split(' '))
                Assert.True(paths.GetProperty(Assignments + route).TryGetProperty(method, out _));
        Assert.True(paths.GetProperty("/api/v1/roadmaps/nodes/{nodeId}/assignments").TryGetProperty("get", out _));
    }
}
