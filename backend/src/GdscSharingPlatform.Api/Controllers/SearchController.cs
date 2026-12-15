using GdscSharingPlatform.Application.Common.Security;
using GdscSharingPlatform.Application.Features.Search;
using Microsoft.AspNetCore.Authorization;
using Microsoft.AspNetCore.Mvc;

namespace GdscSharingPlatform.Api.Controllers;

[ApiController]
[Route("api/v1/search")]
[Authorize(Policy = AuthPolicies.RequireActiveUser, Roles = RoleNames.Admin + "," + RoleNames.Member)]
[ResponseCache(NoStore = true, Location = ResponseCacheLocation.None)]
public sealed class SearchController(IGlobalSearchService search) : ControllerBase
{
    [HttpGet]
    public async Task<ActionResult<IReadOnlyList<SearchResult>>> Search(
        [FromQuery] string q, CancellationToken cancellationToken)
        => Ok(await search.SearchAsync(q, cancellationToken));
}
