using System.Text.Json.Serialization;

namespace GdscSharingPlatform.Application.Features.Memberships.Models;

[JsonConverter(typeof(JsonStringEnumConverter<MemberDirectoryRole>))]
public enum MemberDirectoryRole
{
    Lead,
    SubLead,
    Member
}

[JsonConverter(typeof(JsonStringEnumConverter<MemberDirectoryGrouping>))]
public enum MemberDirectoryGrouping
{
    None,
    Generation,
    Role,
    GenerationRole
}

public sealed class MemberDirectoryQuery
{
    public Guid? MemberId { get; init; }
    public int? Generation { get; init; }
    public MemberDirectoryRole? Role { get; init; }
    public string? Department { get; init; }
    public MemberDirectoryGrouping GroupBy { get; init; }
    public int Page { get; init; } = 1;
    public int PageSize { get; init; } = 20;
}

public sealed record MemberDirectoryGeneration(Guid Id, int Number, string Name);

public sealed record MemberDirectoryDepartment(Guid Id, string Code, string Name, string Slug);

public sealed record MemberDirectoryGroupDepartment(string Code, string Name, string Slug);

public sealed record MemberDirectoryPosition(MemberDirectoryDepartment Department,
    MemberDirectoryRole Role, MemberDirectoryGroupDepartment GroupDepartment);

public sealed record MemberDirectoryMembership(MemberDirectoryGeneration Generation,
    IReadOnlyList<MemberDirectoryPosition> Positions);

public sealed record MemberDirectoryMember(Guid Id, string DisplayName, string? AvatarUrl,
    IReadOnlyList<MemberDirectoryMembership> Memberships);

public sealed record MemberDirectoryGroup(MemberDirectoryGeneration? Generation, MemberDirectoryRole? Role,
    IReadOnlyList<Guid> MemberIds);

public sealed record MemberDirectoryPage(IReadOnlyList<MemberDirectoryMember> Items,
    IReadOnlyList<MemberDirectoryGroup> Groups, int TotalCount, int Page, int PageSize);
