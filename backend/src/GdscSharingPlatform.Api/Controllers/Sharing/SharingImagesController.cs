using System.ComponentModel.DataAnnotations;
using GdscSharingPlatform.Application.Common.Exceptions;
using GdscSharingPlatform.Application.Common.Interfaces;
using GdscSharingPlatform.Application.Common.Security;
using GdscSharingPlatform.Application.Features.Sharing;
using Microsoft.AspNetCore.Authorization;
using Microsoft.AspNetCore.Mvc;
using Microsoft.AspNetCore.RateLimiting;

namespace GdscSharingPlatform.Api.Controllers.Sharing;

[Route("api/v1/sharing/images")]
[Authorize(Policy = AuthPolicies.RequireActiveUser, Roles = RoleNames.Admin + "," + RoleNames.Member)]
public sealed class SharingImagesController(ISharingImageStorage storage) : SharingApiController
{
    private const int MaxRequestBytes = SharingImageRules.MaxBytes + 16 * 1024;

    [HttpPost]
    [Consumes("multipart/form-data")]
    [EnableRateLimiting("sharing-upload")]
    [RequestSizeLimit(MaxRequestBytes)]
    [RequestFormLimits(MultipartBodyLengthLimit = SharingImageRules.MaxBytes)]
    [ProducesResponseType(typeof(SharingImageResponse), StatusCodes.Status201Created)]
    [ProducesResponseType(typeof(ProblemDetails), StatusCodes.Status413PayloadTooLarge)]
    [ProducesResponseType(typeof(ProblemDetails), StatusCodes.Status415UnsupportedMediaType)]
    public async Task<ActionResult<SharingImageResponse>> Create([FromForm] SharingImageForm form, CancellationToken ct)
    {
        var file = form.File;
        if (file.Length == 0) throw new ApplicationValidationException("file", "Choose an image.");
        await using var stream = file.OpenReadStream();
        var url = await storage.SaveAsync(new FileUpload(stream, file.FileName, file.ContentType, file.Length), ct);
        return Created(url, new SharingImageResponse(url));
    }
}

public sealed class SharingImageForm
{
    [Required]
    public IFormFile File { get; set; } = null!;
}

public sealed record SharingImageResponse(string Url);
