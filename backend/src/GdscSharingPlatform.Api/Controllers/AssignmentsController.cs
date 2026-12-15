using GdscSharingPlatform.Api.Controllers.Sharing;
using GdscSharingPlatform.Application.Common.Security;
using GdscSharingPlatform.Application.Features.Assignments;
using Microsoft.AspNetCore.Authorization;
using Microsoft.AspNetCore.Mvc;
using Microsoft.AspNetCore.RateLimiting;

namespace GdscSharingPlatform.Api.Controllers;

[Route("api/v1/assignments")]
[Authorize(Policy = AuthPolicies.RequireActiveUser)]
public sealed class AssignmentsController(IAssignmentService service) : SharingApiController
{
    [HttpGet("managed/departments")]
    public Task<IReadOnlyList<AssignmentDepartment>> Departments(CancellationToken ct) =>
        service.ListManagedDepartmentsAsync(ct);

    [HttpGet("managed/departments/{departmentId:guid}/members")]
    public Task<IReadOnlyList<AssignmentUser>> Members(Guid departmentId, CancellationToken ct) =>
        service.ListMembersAsync(departmentId, ct);

    [HttpPut("managed/departments/{departmentId:guid}/assigners/{userId:guid}")]
    [HttpDelete("managed/departments/{departmentId:guid}/assigners/{userId:guid}")]
    [EnableRateLimiting("social-edit")]
    [ProducesResponseType(204)]
    public async Task<IActionResult> Assigner(Guid departmentId, Guid userId, CancellationToken ct)
    {
        await service.SetAssignerAsync(departmentId, userId, HttpMethods.IsPut(Request.Method), ct);
        return NoContent();
    }

    [HttpGet("managed")]
    public Task<AssignmentPage> Managed([FromQuery] AssignmentQuery query, CancellationToken ct) =>
        service.ListManagedAsync(query, ct);

    [HttpGet("mine")]
    public Task<AssignmentPage> Mine([FromQuery] AssignmentQuery query, CancellationToken ct) =>
        service.ListMineAsync(query, ct);

    [HttpGet("~/api/v1/roadmaps/nodes/{nodeId:guid}/assignments")]
    public Task<IReadOnlyList<AssignmentResponse>> Node(Guid nodeId, CancellationToken ct) =>
        service.ListForNodeAsync(nodeId, ct);

    [HttpGet("{id:guid}")]
    public Task<AssignmentResponse> Get(Guid id, CancellationToken ct) => WithVersion(service.GetAsync(id, ct));

    [HttpPost]
    [EnableRateLimiting("social-edit")]
    [ProducesResponseType(typeof(AssignmentResponse), 201)]
    public async Task<ActionResult<AssignmentResponse>> Create(CreateAssignmentRequest request, CancellationToken ct)
    {
        var result = await WithVersion(service.CreateAsync(request, ct));
        return CreatedAtAction(nameof(Get), new { id = result.Id }, result);
    }

    [HttpPatch("{id:guid}")]
    [EnableRateLimiting("social-edit")]
    public Task<AssignmentResponse> Update(Guid id, UpdateAssignmentRequest request, CancellationToken ct) =>
        WithVersion(service.UpdateAsync(id, request, Version(), ct));

    [HttpDelete("{id:guid}")]
    [EnableRateLimiting("social-edit")]
    [ProducesResponseType(204)]
    public async Task<IActionResult> Delete(Guid id, CancellationToken ct)
    {
        await service.DeleteAsync(id, Version(), ct);
        return NoContent();
    }

    [HttpPost("{id:guid}/publish")]
    [EnableRateLimiting("social-edit")]
    public Task<AssignmentResponse> Publish(Guid id, CancellationToken ct) =>
        WithVersion(service.PublishAsync(id, Version(), ct));

    [HttpPost("{id:guid}/close")]
    [EnableRateLimiting("social-edit")]
    public Task<AssignmentResponse> Close(Guid id, CancellationToken ct) =>
        WithVersion(service.CloseAsync(id, Version(), ct));

    [HttpPut("{id:guid}/assignees")]
    [EnableRateLimiting("social-edit")]
    public Task<AssignmentResponse> Replace(Guid id, ReplaceAssigneesRequest request, CancellationToken ct) =>
        WithVersion(service.ReplaceAssigneesAsync(id, request, Version(), ct));

    [HttpGet("{id:guid}/submissions")]
    public Task<IReadOnlyList<SubmissionResponse>> Submissions(Guid id, CancellationToken ct) =>
        service.ListSubmissionsAsync(id, ct);

    [HttpPost("{id:guid}/submissions/{userId:guid}/review")]
    [EnableRateLimiting("social-edit")]
    public async Task<SubmissionResponse> Review(Guid id, Guid userId, ReviewSubmissionRequest request, CancellationToken ct)
    {
        var result = await service.ReviewAsync(id, userId, request, Version(), ct);
        ETag(result.Version!.Value);
        return result;
    }

    [HttpPut("{id:guid}/submission")]
    [EnableRateLimiting("sharing-submit")]
    public async Task<SubmissionResponse> Submit(Guid id, SubmitAssignmentRequest request, CancellationToken ct)
    {
        var result = await service.SubmitAsync(id, request, Request.Headers.ContainsKey("If-Match") ? Version() : null, ct);
        ETag(result.Version!.Value);
        return result;
    }

    private async Task<AssignmentResponse> WithVersion(Task<AssignmentResponse> task)
    {
        var result = await task;
        ETag(result.Version);
        return result;
    }
}
