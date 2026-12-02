using GdscSharingPlatform.Application.Common.Security;
using GdscSharingPlatform.Application.Features.Sharing;
using Microsoft.AspNetCore.Authorization;
using Microsoft.AspNetCore.Mvc;

namespace GdscSharingPlatform.Api.Controllers.Sharing;

[Route("api/admin/sharing/contents")]
[Authorize(Policy = AuthPolicies.AdminOnly)]
public sealed class AdminSharingContentsController(ISharingContentService service) : SharingApiController
{
    [HttpGet]
    public async Task<ActionResult<SharingPage<ContentSummary>>> List([FromQuery] ContentQuery query, CancellationToken ct)
        => Ok(await service.ListAsync(query, false, true, ct));
    [HttpGet("{id:guid}")]
    public async Task<ActionResult<ContentResponse>> Get(Guid id, CancellationToken ct)
    { var result = await service.GetAsync(id, false, true, ct); ETag(result.Content.Version); return Ok(result); }
    [HttpPost("{id:guid}/return-to-draft")]
    public async Task<ActionResult<ContentResponse>> ReturnToDraft(Guid id, CancellationToken ct)
    { var result = await service.TransitionAsync(id, ContentAction.ReturnToDraft, Version(), ct); ETag(result.Content.Version); return Ok(result); }
    [HttpPost("{id:guid}/archive")]
    public async Task<ActionResult<ContentResponse>> Archive(Guid id, CancellationToken ct)
    { var result = await service.TransitionAsync(id, ContentAction.Archive, Version(), ct); ETag(result.Content.Version); return Ok(result); }
}
