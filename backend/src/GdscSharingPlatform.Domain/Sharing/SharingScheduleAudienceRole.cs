namespace GdscSharingPlatform.Domain.Sharing;

public sealed class SharingScheduleAudienceRole
{
    private SharingScheduleAudienceRole() { }

    public SharingScheduleAudienceRole(Guid scheduleId, Guid clubRoleId)
    {
        SharingScheduleId = scheduleId;
        ClubRoleId = clubRoleId;
    }

    public Guid SharingScheduleId { get; private set; }
    public Guid ClubRoleId { get; private set; }
    public SharingSchedule Schedule { get; private set; } = null!;
}
