using System.Text.Json.Serialization;
using GdscSharingPlatform.Domain.Enums;

namespace GdscSharingPlatform.Application.Features.Assignments;

public sealed record CreateAssignmentRequest(Guid DepartmentId, string Title, DateTimeOffset DueAtUtc,
    Guid[] AssigneeIds, Guid? RoadmapNodeId = null, string? Instructions = null);

public sealed class UpdateAssignmentRequest
{
    public Guid? DepartmentId { get; init; }
    public string? Title { get; init; }
    public DateTimeOffset? DueAtUtc { get; init; }
    public Guid[]? AssigneeIds { get; init; }

    // Explicit null clears these fields. Omission keeps the current value.
    [JsonIgnore] public bool HasNode { get; private set; }
    [JsonIgnore] public bool HasInstructions { get; private set; }
    public Guid? RoadmapNodeId { get; init { field = value; HasNode = true; } }
    public string? Instructions { get; init { field = value; HasInstructions = true; } }
}

public sealed record ReplaceAssigneesRequest(Guid[] UserIds);
public sealed record SubmitAssignmentRequest(Guid? SharingContentId, string? Url, string? Note);
public sealed record ReviewSubmissionRequest(string Decision, string? Note);
public sealed record AssignmentQuery(int Page = 1, int PageSize = 12, string? State = null,
    AssignmentStatus? Status = null, Guid? DepartmentId = null);

public sealed record AssignmentDepartment(Guid Id, string Name, string Slug);
public sealed record AssignmentNode(Guid Id, string Title, string RoadmapSlug);
public sealed record AssignmentUser(Guid Id, string DisplayName, string? AvatarUrl);
public sealed record AssignmentPost(Guid Id, string Title, string Slug);
public sealed record SubmissionResponse(AssignmentUser User, string Status, AssignmentPost? SharingContent,
    string? Url, string? Note, DateTimeOffset? SubmittedAtUtc, bool IsLate, string? ReviewNote,
    DateTimeOffset? ReviewedAtUtc, long? Version);
public sealed record AssignmentResponse(Guid Id, AssignmentDepartment Department, AssignmentNode? RoadmapNode,
    string Title, string? Instructions, DateTimeOffset DueAtUtc, AssignmentStatus Status, AssignmentUser CreatedBy,
    int AssigneeCount, int SubmittedCount, int PendingReviewCount, bool CanManage, bool IsAssignee,
    SubmissionResponse? MySubmission, long Version);
public sealed record AssignmentStats(int Open, int PendingReview, int Participants);
public sealed record AssignmentPage(IReadOnlyList<AssignmentResponse> Items, int TotalCount, int Page, int PageSize,
    AssignmentStats? Stats);

public interface IAssignmentService
{
    Task<IReadOnlyList<AssignmentDepartment>> ListManagedDepartmentsAsync(CancellationToken ct);
    Task<IReadOnlyList<AssignmentUser>> ListMembersAsync(Guid departmentId, CancellationToken ct);
    Task SetAssignerAsync(Guid departmentId, Guid userId, bool grant, CancellationToken ct);
    Task<AssignmentPage> ListManagedAsync(AssignmentQuery query, CancellationToken ct);
    Task<AssignmentPage> ListMineAsync(AssignmentQuery query, CancellationToken ct);
    Task<IReadOnlyList<AssignmentResponse>> ListForNodeAsync(Guid nodeId, CancellationToken ct);
    Task<AssignmentResponse> GetAsync(Guid id, CancellationToken ct);
    Task<AssignmentResponse> CreateAsync(CreateAssignmentRequest request, CancellationToken ct);
    Task<AssignmentResponse> UpdateAsync(Guid id, UpdateAssignmentRequest request, long version, CancellationToken ct);
    Task DeleteAsync(Guid id, long version, CancellationToken ct);
    Task<AssignmentResponse> PublishAsync(Guid id, long version, CancellationToken ct);
    Task<AssignmentResponse> CloseAsync(Guid id, long version, CancellationToken ct);
    Task<AssignmentResponse> ReplaceAssigneesAsync(Guid id, ReplaceAssigneesRequest request, long version, CancellationToken ct);
    Task<IReadOnlyList<SubmissionResponse>> ListSubmissionsAsync(Guid id, CancellationToken ct);
    Task<SubmissionResponse> SubmitAsync(Guid id, SubmitAssignmentRequest request, long? version, CancellationToken ct);
    Task<SubmissionResponse> ReviewAsync(Guid id, Guid userId, ReviewSubmissionRequest request, long version, CancellationToken ct);
}
