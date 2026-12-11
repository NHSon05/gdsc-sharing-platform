using FluentValidation;
using GdscSharingPlatform.Application.Common.Exceptions;
using GdscSharingPlatform.Domain.Enums;
using GdscSharingPlatform.Domain.Sharing;

namespace GdscSharingPlatform.Application.Features.Sharing;

public static class SharingRules
{
    // Long sessions block every other schedule of their presenters (overlap check), so cap them.
    public static TimeSpan MaxDuration(SharingType type) => type == SharingType.Event ? TimeSpan.FromDays(7) : TimeSpan.FromHours(24);

    public static bool HttpUrl(string? value) => value is not null && value.Length <= 2048
        && Uri.TryCreate(value, UriKind.Absolute, out var uri) && uri.Scheme is "http" or "https"
        && !string.IsNullOrEmpty(uri.Host) && string.IsNullOrEmpty(uri.UserInfo) && !value.Any(char.IsControl);

    public static bool ImageUrl(string value) => HttpUrl(value) || SharingImageRules.IsUploadedUrl(value);

    public static bool CanRead(SharingContent content, Guid userId, bool admin) => admin
        || content.Status == SharingContentStatus.Published
        || content.Authors.Any(a => a.UserId == userId && (a.AuthorRole == SharingAuthorRole.Owner
            || content.Status != SharingContentStatus.Draft));

    public static void RequireEdit(SharingContent content, Guid userId, bool admin)
    {
        var owner = content.Authors.Any(a => a.UserId == userId && a.AuthorRole == SharingAuthorRole.Owner);
        var contributor = content.Authors.Any(a => a.UserId == userId && a.AuthorRole == SharingAuthorRole.Contributor);
        if (!owner && !admin && !(contributor && content.Status == SharingContentStatus.Rejected))
            throw new ForbiddenAccessException();
        if (content.Status is SharingContentStatus.PendingReview or SharingContentStatus.Archived)
            throw new ApplicationValidationException("Content is locked in this status.");
        if (content.Status == SharingContentStatus.Published && !owner)
            throw new ForbiddenAccessException("Only the Owner may edit Published content directly.");
    }

    public static DateTimeOffset ToUtc(DateTime local, string timeZoneId, string fieldName = "startsAtLocal")
    {
        if (local.Kind != DateTimeKind.Unspecified)
            throw new ApplicationValidationException(fieldName, "Local times must not contain a UTC marker or offset.");
        try
        {
            // Persist the documented IANA identifier; reject platform-specific Windows zone names.
            if (!TimeZoneInfo.TryConvertIanaIdToWindowsId(timeZoneId, out _) && timeZoneId != "UTC")
                throw new TimeZoneNotFoundException();
            var zone = TimeZoneInfo.FindSystemTimeZoneById(timeZoneId);
            if (zone.IsInvalidTime(local) || zone.IsAmbiguousTime(local))
                throw new ApplicationValidationException(fieldName, "Local time is missing or ambiguous due to daylight saving.");
            return new DateTimeOffset(TimeZoneInfo.ConvertTimeToUtc(local, zone));
        }
        catch (Exception e) when (e is TimeZoneNotFoundException or InvalidTimeZoneException or ArgumentException)
        { throw new ApplicationValidationException("timeZoneId", "Choose a valid IANA time zone."); }
    }
}

public sealed class ContentRequestValidator : AbstractValidator<ContentRequest>
{
    public ContentRequestValidator()
    {
        RuleFor(x => x.Title).NotEmpty().MaximumLength(200);
        RuleFor(x => x.Slug).NotEmpty().MaximumLength(200).Matches("^[a-z0-9]+(-[a-z0-9]+)*$");
        RuleFor(x => x.Summary).NotEmpty().MaximumLength(1000);
        RuleFor(x => x.BodyMarkdown).NotEmpty().MaximumLength(100_000);
        RuleFor(x => x.CoverImageUrl).Must(x => x is null || SharingRules.ImageUrl(x));
        RuleFor(x => x).Must(x => SharingImageRules.WithinArticleLimit(x.CoverImageUrl, x.BodyMarkdown))
            .WithMessage($"Use up to {SharingImageRules.MaxImagesPerArticle} uploaded images per article, including the cover.");
        RuleFor(x => x.TagIds).NotNull().Must(ValidIds);
        RuleFor(x => x.ContributorUserIds).NotNull().Must(ValidIds);
    }
    internal static bool ValidIds(IReadOnlyList<Guid>? ids) => ids is not null && ids.Count <= 100
        && ids.All(id => id != Guid.Empty) && ids.Distinct().Count() == ids.Count;
}
public sealed class ResourceRequestValidator : AbstractValidator<ResourceRequest>
{
    public ResourceRequestValidator()
    {
        RuleFor(x => x.Title).NotEmpty().MaximumLength(200);
        RuleFor(x => x.Description).MaximumLength(1000);
        RuleFor(x => x.ExternalUrl).Must(x => x is null || SharingRules.HttpUrl(x));
        RuleFor(x => x.SortOrder).GreaterThanOrEqualTo(0);
    }
}
public sealed class TagRequestValidator : AbstractValidator<TagRequest>
{
    public TagRequestValidator()
    {
        RuleFor(x => x.Name).NotEmpty().MaximumLength(100);
        RuleFor(x => x.Slug).NotEmpty().MaximumLength(100).Matches("^[a-z0-9]+(-[a-z0-9]+)*$");
        RuleFor(x => x.Color).Matches("^#[0-9a-fA-F]{6}$").When(x => x.Color is not null);
    }
}
public sealed class TagStatusRequestValidator : AbstractValidator<TagStatusRequest>
{ public TagStatusRequestValidator() => RuleFor(x => x.IsActive).NotNull(); }
public sealed class CancelScheduleRequestValidator : AbstractValidator<CancelScheduleRequest>
{ public CancelScheduleRequestValidator() => RuleFor(x => x.Reason).NotEmpty().MaximumLength(4000); }
public sealed class ReorderResourcesRequestValidator : AbstractValidator<ReorderResourcesRequest>
{ public ReorderResourcesRequestValidator() => RuleFor(x => x.Ids).NotNull().Must(ContentRequestValidator.ValidIds); }
public sealed class ScheduleContentsRequestValidator : AbstractValidator<ScheduleContentsRequest>
{ public ScheduleContentsRequestValidator() => RuleFor(x => x.ContentIds).NotNull().Must(ContentRequestValidator.ValidIds); }
public sealed class PresenterRequestValidator : AbstractValidator<PresenterRequest>
{
    public PresenterRequestValidator()
    { RuleFor(x => x.UserId).NotEmpty(); RuleFor(x => x.Role).IsInEnum(); RuleFor(x => x.SortOrder).GreaterThanOrEqualTo(0); }
}
public sealed class PresentersRequestValidator : AbstractValidator<PresentersRequest>
{
    public PresentersRequestValidator()
    {
        RuleFor(x => x.Presenters).NotNull().Must(x => x is not null && x.Count <= 100 && x.All(p => p is not null)
            && x.Select(p => (p.UserId, p.Role)).Distinct().Count() == x.Count);
        RuleForEach(x => x.Presenters).NotNull().SetValidator(new PresenterRequestValidator());
    }
}
public sealed class AudienceRequestValidator : AbstractValidator<AudienceRequest>
{
    public AudienceRequestValidator()
    {
        RuleFor(x => x.AudienceScope).IsInEnum();
        RuleFor(x => x.GenerationIds).NotNull().Must(ContentRequestValidator.ValidIds);
        RuleFor(x => x.DepartmentIds).NotNull().Must(ContentRequestValidator.ValidIds);
        RuleFor(x => x.ClubRoleIds).Must(x => x is null || ContentRequestValidator.ValidIds(x));
        RuleFor(x => x).Must(x =>
        {
            if (x.GenerationIds is null || x.DepartmentIds is null) return false;
            var count = x.GenerationIds.Count + x.DepartmentIds.Count + (x.ClubRoleIds?.Count ?? 0);
            return x.AudienceScope == AudienceScope.AllMembers ? count == 0 : count > 0;
        }).WithMessage("Select at least one audience, or clear targets for AllMembers.");
    }
}
public sealed class ScheduleRequestValidator : AbstractValidator<ScheduleRequest>
{
    public ScheduleRequestValidator()
    {
        RuleFor(x => x.Title).NotEmpty().MaximumLength(200);
        RuleFor(x => x.Description).MaximumLength(100_000);
        RuleFor(x => x.SharingType).IsInEnum(); RuleFor(x => x.DeliveryMode).IsInEnum();
        RuleFor(x => x.TimeZoneId).NotEmpty().MaximumLength(100);
        RuleFor(x => x.StartsAtLocal).NotEmpty(); RuleFor(x => x.EndsAtLocal).GreaterThan(x => x.StartsAtLocal);
        RuleFor(x => x.EndsAtLocal).Must((x, end) => end - x.StartsAtLocal <= SharingRules.MaxDuration(x.SharingType))
            .WithMessage(x => $"A {x.SharingType} can last at most {SharingRules.MaxDuration(x.SharingType).TotalHours:0} hours.");
        RuleFor(x => x.Location).MaximumLength(500).NotEmpty().When(x => x.DeliveryMode is DeliveryMode.Offline or DeliveryMode.Hybrid);
        RuleFor(x => x.Location).MaximumLength(500);
        RuleFor(x => x.MeetingUrl).Must(x => x is null || SharingRules.HttpUrl(x));
        RuleFor(x => x.MeetingUrl).NotEmpty().When(x => x.DeliveryMode is DeliveryMode.Online or DeliveryMode.Hybrid);
        RuleFor(x => new PresentersRequest(x.Presenters)).SetValidator(new PresentersRequestValidator());
        RuleFor(x => new ScheduleContentsRequest(x.ContentIds)).SetValidator(new ScheduleContentsRequestValidator());
        RuleFor(x => new AudienceRequest(x.AudienceScope, x.GenerationIds, x.DepartmentIds, x.ClubRoleIds))
            .SetValidator(new AudienceRequestValidator());
        When(x => x.Details is not null, () =>
        {
            RuleFor(x => x.Details!.CoverImageUrl).Must(x => x is null || SharingRules.ImageUrl(x));
            RuleFor(x => x.Details!.ResourceUrl).Must(x => x is null || SharingRules.HttpUrl(x));
            RuleFor(x => x.Details!.RegistrationUrl).Must(x => x is null || SharingRules.HttpUrl(x));
        });
    }
}
public sealed class ContentQueryValidator : AbstractValidator<ContentQuery>
{
    public ContentQueryValidator()
    {
        RuleFor(x => x.Page).InclusiveBetween(1, 100_000); RuleFor(x => x.PageSize).InclusiveBetween(1, 100);
        RuleFor(x => x.Search).MaximumLength(200); RuleFor(x => x.Status).IsInEnum();
        RuleFor(x => x.Sort).Must(x => x is "newest" or "oldest" or "title");
    }
}
public sealed class ScheduleQueryValidator : AbstractValidator<ScheduleQuery>
{
    public ScheduleQueryValidator()
    {
        RuleFor(x => x.Page).InclusiveBetween(1, 100_000); RuleFor(x => x.PageSize).InclusiveBetween(1, 100);
        RuleFor(x => x.Status).IsInEnum(); RuleFor(x => x.DeliveryMode).IsInEnum(); RuleFor(x => x.SharingType).IsInEnum();
        RuleFor(x => x.To).GreaterThan(x => x.From).When(x => x.From.HasValue && x.To.HasValue);
    }
}

public sealed class CreateCommentRequestValidator : AbstractValidator<CreateCommentRequest>
{
    public CreateCommentRequestValidator() => RuleFor(x => x.BodyMarkdown).Must(ValidBody);
    internal static bool ValidBody(string? value)
    {
        if (value is null || value.Trim().Length is < 1 or > 2_000) return false;
        // Limited Markdown: no raw HTML or executable URL schemes. Rendering still needs a sanitizer.
        var decoded = System.Net.WebUtility.HtmlDecode(value);
        for (var i = 0; i < 3; i++) decoded = Uri.UnescapeDataString(decoded);
        var compact = string.Concat(decoded.Where(c => !char.IsWhiteSpace(c) && !char.IsControl(c)));
        return !System.Text.RegularExpressions.Regex.IsMatch(decoded, @"<[/!?a-zA-Z]", System.Text.RegularExpressions.RegexOptions.CultureInvariant)
            && !new[] { "javascript:", "vbscript:", "data:" }.Any(x => compact.Contains(x, StringComparison.OrdinalIgnoreCase));
    }
}
public sealed class UpdateCommentRequestValidator : AbstractValidator<UpdateCommentRequest>
{
    public UpdateCommentRequestValidator()
    {
        RuleFor(x => x.BodyMarkdown).Must(CreateCommentRequestValidator.ValidBody);
        RuleFor(x => x.Version).GreaterThanOrEqualTo(0);
    }
}
public sealed class HideCommentRequestValidator : AbstractValidator<HideCommentRequest>
{
    public HideCommentRequestValidator() => RuleFor(x => x.Reason).NotEmpty().MaximumLength(2_000);
}
public sealed class CommentQueryValidator : AbstractValidator<CommentQuery>
{
    public CommentQueryValidator()
    {
        RuleFor(x => x.Cursor).MaximumLength(512);
        RuleFor(x => x.PageSize).InclusiveBetween(1, 100);
        RuleFor(x => x.Sort).Must(x => x is "oldest" or "newest");
    }
}
public sealed class RsvpRequestValidator : AbstractValidator<RsvpRequest>
{
    public RsvpRequestValidator()
    {
        RuleFor(x => x.Status).IsInEnum();
        RuleFor(x => x.Version).GreaterThanOrEqualTo(0).When(x => x.Version.HasValue);
    }
}
public sealed class NotificationQueryValidator : AbstractValidator<NotificationQuery>
{
    public NotificationQueryValidator()
    {
        RuleFor(x => x.Cursor).MaximumLength(512);
        RuleFor(x => x.PageSize).InclusiveBetween(1, 100);
        RuleFor(x => x.Type).IsInEnum();
    }
}

public sealed class CreateContentReportRequestValidator : AbstractValidator<CreateContentReportRequest>
{
    public CreateContentReportRequestValidator()
    {
        RuleFor(x => x.Reason).IsInEnum();
        RuleFor(x => x.Details).MaximumLength(ContentReport.MaxDetailsLength);
        RuleFor(x => x.Details).NotEmpty().When(x => x.Reason == ContentReportReason.Other)
            .WithMessage("Describe the problem when the reason is Other.");
    }
}
public sealed class HandleContentReportRequestValidator : AbstractValidator<HandleContentReportRequest>
{
    public HandleContentReportRequestValidator() => RuleFor(x => x.Status)
        .Must(x => x is ContentReportStatus.Resolved or ContentReportStatus.Dismissed)
        .WithMessage("Status must be Resolved or Dismissed.");
}
public sealed class ContentReportQueryValidator : AbstractValidator<ContentReportQuery>
{
    public ContentReportQueryValidator()
    {
        RuleFor(x => x.Status).IsInEnum();
        RuleFor(x => x.Page).InclusiveBetween(1, 100_000);
        RuleFor(x => x.PageSize).InclusiveBetween(1, 100);
    }
}
