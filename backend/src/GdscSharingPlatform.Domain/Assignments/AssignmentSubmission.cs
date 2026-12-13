using GdscSharingPlatform.Domain.Common;
using GdscSharingPlatform.Domain.Enums;

namespace GdscSharingPlatform.Domain.Assignments;

public sealed class AssignmentSubmission : BaseEntity
{
    public const int MaxUrlLength = 2048;
    public const int MaxNoteLength = 2000;

    private AssignmentSubmission() { }

    internal AssignmentSubmission(Guid assignmentId, Guid userId, Guid? sharingContentId, string? url, string? note,
        DateTimeOffset nowUtc, bool isLate)
    {
        AssignmentId = assignmentId;
        UserId = Rules.RequiredId(userId, nameof(userId));
        SetWork(sharingContentId, url, note, nowUtc, isLate);
    }

    public Guid AssignmentId { get; private set; }
    public Guid UserId { get; private set; }
    public Guid? SharingContentId { get; private set; }
    public string? Url { get; private set; }
    public string? Note { get; private set; }
    public DateTimeOffset SubmittedAtUtc { get; private set; }
    public bool IsLate { get; private set; }
    public AssignmentSubmissionStatus Status { get; private set; } = AssignmentSubmissionStatus.Submitted;
    public string? ReviewNote { get; private set; }
    public Guid? ReviewedByUserId { get; private set; }
    public DateTimeOffset? ReviewedAtUtc { get; private set; }
    public long Version { get; private set; }

    public void Review(bool approve, string? note, Guid reviewerUserId, DateTimeOffset nowUtc)
    {
        if (Status != AssignmentSubmissionStatus.Submitted) throw new InvalidOperationException("Only a submitted entry can be reviewed.");
        var reviewNote = Rules.Optional(note, MaxNoteLength, nameof(note));
        if (!approve && reviewNote is null) throw new ArgumentException("Explain the changes you are asking for.", nameof(note));
        Status = approve ? AssignmentSubmissionStatus.Approved : AssignmentSubmissionStatus.ChangesRequested;
        ReviewNote = reviewNote;
        ReviewedByUserId = Rules.RequiredId(reviewerUserId, nameof(reviewerUserId));
        ReviewedAtUtc = nowUtc;
        Version++;
        UpdatedAtUtc = nowUtc;
    }

    internal void Resubmit(Guid? sharingContentId, string? url, string? note, DateTimeOffset nowUtc, bool isLate)
    {
        if (Status == AssignmentSubmissionStatus.Approved) throw new InvalidOperationException("An approved submission is locked.");
        SetWork(sharingContentId, url, note, nowUtc, isLate);
        Status = AssignmentSubmissionStatus.Submitted;
        Version++;
        UpdatedAtUtc = nowUtc;
    }

    private void SetWork(Guid? sharingContentId, string? url, string? note, DateTimeOffset nowUtc, bool isLate)
    {
        if (sharingContentId == Guid.Empty) throw new ArgumentException("A valid id is required.", nameof(sharingContentId));
        var cleanUrl = Rules.Optional(url, MaxUrlLength, nameof(url));
        if (cleanUrl is not null && !(Uri.TryCreate(cleanUrl, UriKind.Absolute, out var uri) && uri.Scheme is "http" or "https"))
            throw new ArgumentException("Only http and https links are allowed.", nameof(url));
        if (sharingContentId is null && cleanUrl is null)
            throw new ArgumentException("Attach a sharing post or a link.", nameof(url));
        SharingContentId = sharingContentId;
        Url = cleanUrl;
        Note = Rules.Optional(note, MaxNoteLength, nameof(note));
        SubmittedAtUtc = nowUtc;
        IsLate = isLate;
    }
}
