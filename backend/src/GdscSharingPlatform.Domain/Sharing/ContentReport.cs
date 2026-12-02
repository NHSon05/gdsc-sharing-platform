using GdscSharingPlatform.Domain.Common;
using GdscSharingPlatform.Domain.Enums;

namespace GdscSharingPlatform.Domain.Sharing;

public sealed class ContentReport : BaseEntity
{
    public const int MaxDetailsLength = 2000;

    private ContentReport() { }

    public ContentReport(Guid sharingContentId, Guid reporterUserId, ContentReportReason reason, string? details)
    {
        SharingContentId = RequiredId(sharingContentId, nameof(sharingContentId));
        ReporterUserId = RequiredId(reporterUserId, nameof(reporterUserId));
        if (!Enum.IsDefined(reason)) throw new ArgumentOutOfRangeException(nameof(reason));
        Reason = reason;
        Details = string.IsNullOrWhiteSpace(details) ? null
            : details.Trim().Length > MaxDetailsLength ? throw new ArgumentOutOfRangeException(nameof(details)) : details.Trim();
        if (reason == ContentReportReason.Other && Details is null)
            throw new ArgumentException("Details are required when the reason is Other.", nameof(details));
    }

    public Guid SharingContentId { get; private set; }
    public Guid ReporterUserId { get; private set; }
    public ContentReportReason Reason { get; private set; }
    public string? Details { get; private set; }
    public ContentReportStatus Status { get; private set; } = ContentReportStatus.Open;
    public Guid? HandledByUserId { get; private set; }
    public DateTimeOffset? HandledAtUtc { get; private set; }

    public void Handle(ContentReportStatus outcome, Guid adminUserId)
    {
        if (Status != ContentReportStatus.Open) throw new InvalidOperationException("Only open reports can be handled.");
        if (outcome is not (ContentReportStatus.Resolved or ContentReportStatus.Dismissed))
            throw new InvalidOperationException("A report can only be resolved or dismissed.");
        Status = outcome;
        HandledByUserId = RequiredId(adminUserId, nameof(adminUserId));
        HandledAtUtc = DateTimeOffset.UtcNow;
        UpdatedAtUtc = HandledAtUtc;
    }

    private static Guid RequiredId(Guid value, string name) => value == Guid.Empty
        ? throw new ArgumentException("A valid id is required.", name) : value;
}
