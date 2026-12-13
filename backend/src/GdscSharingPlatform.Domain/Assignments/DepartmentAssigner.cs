namespace GdscSharingPlatform.Domain.Assignments;

public sealed class DepartmentAssigner
{
    public DepartmentAssigner(Guid departmentId, Guid userId, Guid grantedByUserId)
    {
        DepartmentId = Rules.RequiredId(departmentId, nameof(departmentId));
        UserId = Rules.RequiredId(userId, nameof(userId));
        GrantedByUserId = Rules.RequiredId(grantedByUserId, nameof(grantedByUserId));
    }

    public Guid DepartmentId { get; private set; }
    public Guid UserId { get; private set; }
    public Guid GrantedByUserId { get; private set; }
    public DateTimeOffset GrantedAtUtc { get; private set; } = DateTimeOffset.UtcNow;
}
