using GdscSharingPlatform.Application.Common.Security;
using GdscSharingPlatform.Application.Features.Memberships.Interfaces;
using GdscSharingPlatform.Application.Features.Memberships.Models;
using Microsoft.AspNetCore.Authorization;
using Microsoft.AspNetCore.Mvc;

namespace GdscSharingPlatform.Api.Controllers;

[ApiController]
[Route("api/v1/members/core-team")]
[Authorize(Policy = AuthPolicies.RequireActiveUser)]
public sealed class CoreTeamController(IMemberMembershipService membershipService) : ControllerBase
{
    [HttpGet]
    [ProducesResponseType(typeof(IReadOnlyList<CoreTeamMemberDto>), StatusCodes.Status200OK)]
    [ProducesResponseType(StatusCodes.Status401Unauthorized)]
    [ProducesResponseType(StatusCodes.Status403Forbidden)]
    public async Task<ActionResult<IReadOnlyList<CoreTeamMemberDto>>> GetCoreTeam(
        CancellationToken cancellationToken)
    {
        return Ok(await membershipService.GetCoreTeamAsync(cancellationToken));
    }
}
