using GdscSharingPlatform.Domain.Common;
using GdscSharingPlatform.Domain.Enums;

namespace GdscSharingPlatform.Domain.Assignments;

/// <summary>
/// Work a department's managers hand to chosen members. The aggregate owns its assignees and
/// submissions, so load both collections before calling ReplaceAssignees or Submit.
/// </summary>
public sealed class Assignment : BaseEntity
{
    public const int MaxTitleLength = 200;
    public const int MaxInstructionsLength = 20000;

    private Assignment() { }

    public Assignment(Guid departmentId, string title, string? instructions, DateTimeOffset dueAtUtc,
        Guid createdByUserId, Guid? roadmapNodeId = null)
    {
        CreatedByUserId = Rules.RequiredId(createdByUserId, nameof(createdByUserId));
        SetDetails(departmentId, title, instructions, dueAtUtc, roadmapNodeId);
    }

    public Guid DepartmentId { get; private set; }
    public Guid? RoadmapNodeId { get; private set; }
    public string Title { get; private set; } = string.Empty;
    public string? Instructions { get; private set; }
    public DateTimeOffset DueAtUtc { get; private set; }
    public AssignmentStatus Status { get; private set; } = AssignmentStatus.Draft;
    public Guid CreatedByUserId { get; private set; }
    public DateTimeOffset? PublishedAtUtc { get; private set; }
    public DateTimeOffset? ClosedAtUtc { get; private set; }
    public long Version { get; private set; }
    public ICollection<AssignmentAssignee> Assignees { get; private set; } = new List<AssignmentAssignee>();
    public ICollection<AssignmentSubmission> Submissions { get; private set; } = new List<AssignmentSubmission>();

    /// <summary>Only drafts can be deleted; they never hold submissions.</summary>
    public bool CanDelete => Status == AssignmentStatus.Draft;

    public void Update(Guid departmentId, string title, string? instructions, DateTimeOffset dueAtUtc,
        Guid? roadmapNodeId, Guid actorUserId)
    {
        if (Status == AssignmentStatus.Closed) throw new InvalidOperationException("A closed assignment cannot be edited.");
        SetDetails(departmentId, title, instructions, dueAtUtc, roadmapNodeId);
        Touch(actorUserId);
    }

    public void Publish(Guid actorUserId, DateTimeOffset nowUtc)
    {
        RequireStatus(AssignmentStatus.Draft);
        if (Assignees.Count == 0) throw new InvalidOperationException("An assignment needs at least one assignee.");
        Status = AssignmentStatus.Published;
        PublishedAtUtc = nowUtc;
        Touch(actorUserId);
    }

    public void Close(Guid actorUserId, DateTimeOffset nowUtc)
    {
        RequireStatus(AssignmentStatus.Published);
        Status = AssignmentStatus.Closed;
        ClosedAtUtc = nowUtc;
        Touch(actorUserId);
    }

    /// <summary>Replaces the assignee list and returns the users added, for notifications.</summary>
    public IReadOnlyList<Guid> ReplaceAssignees(IEnumerable<Guid> userIds, Guid actorUserId, DateTimeOffset nowUtc)
    {
        if (Status == AssignmentStatus.Closed) throw new InvalidOperationException("A closed assignment cannot change assignees.");
        var wanted = userIds.Select(id => Rules.RequiredId(id, nameof(userIds))).ToHashSet();
        var removed = Assignees.Where(a => !wanted.Contains(a.UserId)).ToList();
        if (removed.Any(a => Submissions.Any(s => s.UserId == a.UserId)))
            throw new InvalidOperationException("An assignee who has submitted cannot be removed.");

        foreach (var assignee in removed) Assignees.Remove(assignee);
        var added = wanted.Where(id => Assignees.All(a => a.UserId != id)).ToList();
        foreach (var userId in added) Assignees.Add(new AssignmentAssignee(Id, userId, actorUserId, nowUtc));
        Touch(actorUserId);
        return added;
    }

    /// <summary>Creates the member's submission or replaces it; one submission per member.</summary>
    public AssignmentSubmission Submit(Guid userId, Guid? sharingContentId, string? url, string? note, DateTimeOffset nowUtc)
    {
        if (Status != AssignmentStatus.Published) throw new InvalidOperationException("Only a published assignment accepts submissions.");
        if (Assignees.All(a => a.UserId != userId)) throw new InvalidOperationException("Only an assignee can submit.");

        var isLate = nowUtc > DueAtUtc;
        var submission = Submissions.SingleOrDefault(s => s.UserId == userId);
        if (submission is null)
        {
            submission = new AssignmentSubmission(Id, userId, sharingContentId, url, note, nowUtc, isLate);
            Submissions.Add(submission);
        }
        else
        {
            submission.Resubmit(sharingContentId, url, note, nowUtc, isLate);
        }
        return submission;
    }

    private void SetDetails(Guid departmentId, string title, string? instructions, DateTimeOffset dueAtUtc, Guid? roadmapNodeId)
    {
        DepartmentId = Rules.RequiredId(departmentId, nameof(departmentId));
        RoadmapNodeId = roadmapNodeId == Guid.Empty ? throw new ArgumentException("A valid id is required.", nameof(roadmapNodeId)) : roadmapNodeId;
        Title = Rules.Required(title, MaxTitleLength, nameof(title));
        Instructions = Rules.Optional(instructions, MaxInstructionsLength, nameof(instructions));
        DueAtUtc = dueAtUtc;
    }

    private void RequireStatus(AssignmentStatus status)
    {
        if (Status != status) throw new InvalidOperationException("Invalid assignment status transition.");
    }

    private void Touch(Guid actorUserId)
    {
        Rules.RequiredId(actorUserId, nameof(actorUserId));
        Version++;
        UpdatedAtUtc = DateTimeOffset.UtcNow;
    }
}
