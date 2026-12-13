namespace GdscSharingPlatform.Domain.Assignments;

public sealed class AssignmentAssignee
{
    private AssignmentAssignee() { }

    internal AssignmentAssignee(Guid assignmentId, Guid userId, Guid assignedByUserId, DateTimeOffset assignedAtUtc)
    {
        AssignmentId = assignmentId;
        UserId = Rules.RequiredId(userId, nameof(userId));
        AssignedByUserId = Rules.RequiredId(assignedByUserId, nameof(assignedByUserId));
        AssignedAtUtc = assignedAtUtc;
    }

    public Guid AssignmentId { get; private set; }
    public Guid UserId { get; private set; }
    public Guid AssignedByUserId { get; private set; }
    public DateTimeOffset AssignedAtUtc { get; private set; }
}
