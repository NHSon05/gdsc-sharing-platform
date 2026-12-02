using GdscSharingPlatform.Application.Common.Security;
using GdscSharingPlatform.Application.Features.Memberships.Interfaces;
using GdscSharingPlatform.Application.Features.Memberships.Models;
using Microsoft.AspNetCore.Authorization;
using Microsoft.AspNetCore.Mvc;

namespace GdscSharingPlatform.Api.Controllers;

[ApiController]
[Route("api/v1/member-directory")]
[Authorize(Policy = AuthPolicies.RequireActiveUser, Roles = RoleNames.Admin + "," + RoleNames.Member)]
[ResponseCache(NoStore = true, Location = ResponseCacheLocation.None)]
public sealed class MemberDirectoryController(IMemberDirectoryService directoryService) : ControllerBase
{
    [HttpGet]
    [ProducesResponseType(typeof(MemberDirectoryPage), StatusCodes.Status200OK)]
    [ProducesResponseType(typeof(ValidationProblemDetails), StatusCodes.Status400BadRequest)]
    [ProducesResponseType(StatusCodes.Status401Unauthorized)]
    [ProducesResponseType(StatusCodes.Status403Forbidden)]
    public async Task<ActionResult<MemberDirectoryPage>> List(
        [FromQuery] MemberDirectoryQuery query, CancellationToken cancellationToken)
        => Ok(await directoryService.ListAsync(query, cancellationToken));
}
