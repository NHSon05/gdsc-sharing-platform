using GdscSharingPlatform.Domain.Assignments;
using GdscSharingPlatform.Domain.Enums;

namespace GdscSharingPlatform.UnitTests.Domain;

public class AssignmentTests
{
    private static readonly Guid Department = Guid.NewGuid();
    private static readonly Guid Manager = Guid.NewGuid();
    private static readonly Guid Member = Guid.NewGuid();
    private static readonly DateTimeOffset Due = new(2026, 12, 31, 17, 0, 0, TimeSpan.Zero);

    private static Assignment Published(params Guid[] assignees)
    {
        var assignment = new Assignment(Department, " Build a REST API ", null, Due, Manager);
        assignment.ReplaceAssignees(assignees.Length == 0 ? [Member] : assignees, Manager, Due.AddDays(-10));
        assignment.Publish(Manager, Due.AddDays(-10));
        return assignment;
    }

    [Fact]
    public void Constructor_WithoutRoadmapNode_StartsAsDraft()
    {
        var assignment = new Assignment(Department, " Build a REST API ", "  ", Due, Manager);

        Assert.Equal("Build a REST API", assignment.Title);
        Assert.Null(assignment.Instructions);
        Assert.Null(assignment.RoadmapNodeId);
        Assert.Equal(AssignmentStatus.Draft, assignment.Status);
        Assert.True(assignment.CanDelete);
    }

    [Fact]
    public void Constructor_RejectsMissingDepartmentOrTitle()
    {
        Assert.Throws<ArgumentException>(() => new Assignment(Guid.Empty, "Title", null, Due, Manager));
        Assert.Throws<ArgumentException>(() => new Assignment(Department, " ", null, Due, Manager));
        Assert.Throws<ArgumentOutOfRangeException>(() =>
            new Assignment(Department, new string('a', Assignment.MaxTitleLength + 1), null, Due, Manager));
    }

    [Fact]
    public void Publish_RequiresAssignees_ThenCloses()
    {
        var assignment = new Assignment(Department, "Title", null, Due, Manager);
        Assert.Throws<InvalidOperationException>(() => assignment.Publish(Manager, Due));

        assignment.ReplaceAssignees([Member], Manager, Due);
        assignment.Publish(Manager, Due);
        Assert.Equal(AssignmentStatus.Published, assignment.Status);
        Assert.False(assignment.CanDelete);
        Assert.Throws<InvalidOperationException>(() => assignment.Publish(Manager, Due));

        assignment.Close(Manager, Due);
        Assert.Equal(AssignmentStatus.Closed, assignment.Status);
        Assert.Throws<InvalidOperationException>(() => assignment.Update(Department, "New", null, Due, null, Manager));
        Assert.Throws<InvalidOperationException>(() => assignment.ReplaceAssignees([Member], Manager, Due));
    }

    [Fact]
    public void Close_FromDraft_Throws()
    {
        var assignment = new Assignment(Department, "Title", null, Due, Manager);
        Assert.Throws<InvalidOperationException>(() => assignment.Close(Manager, Due));
    }

    [Fact]
    public void ReplaceAssignees_ReturnsOnlyNewUsers_AndKeepsSubmitters()
    {
        var other = Guid.NewGuid();
        var assignment = Published(Member);
        assignment.Submit(Member, null, "https://github.com/me/api", null, Due.AddDays(-1));

        var added = assignment.ReplaceAssignees([Member, other, other], Manager, Due);

        Assert.Equal([other], added);
        Assert.Equal(2, assignment.Assignees.Count);
        Assert.Throws<InvalidOperationException>(() => assignment.ReplaceAssignees([other], Manager, Due));
    }

    [Fact]
    public void Submit_OnlyAssigneesOfPublishedAssignment()
    {
        var draft = new Assignment(Department, "Title", null, Due, Manager);
        draft.ReplaceAssignees([Member], Manager, Due);
        Assert.Throws<InvalidOperationException>(() => draft.Submit(Member, null, "https://x.dev", null, Due));

        var assignment = Published(Member);
        Assert.Throws<InvalidOperationException>(() => assignment.Submit(Guid.NewGuid(), null, "https://x.dev", null, Due));

        assignment.Close(Manager, Due);
        Assert.Throws<InvalidOperationException>(() => assignment.Submit(Member, null, "https://x.dev", null, Due));
    }

    [Theory]
    [InlineData(null)]
    [InlineData("   ")]
    [InlineData("javascript:alert(1)")]
    [InlineData("ftp://files.example.com/a")]
    [InlineData("not a url")]
    public void Submit_WithoutPostRequiresHttpLink(string? url)
    {
        var assignment = Published(Member);
        Assert.Throws<ArgumentException>(() => assignment.Submit(Member, null, url, null, Due));
    }

    [Fact]
    public void Submit_WithSharingPostOnly_IsAccepted()
    {
        var post = Guid.NewGuid();
        var submission = Published(Member).Submit(Member, post, null, " notes ", Due);

        Assert.Equal(post, submission.SharingContentId);
        Assert.Null(submission.Url);
        Assert.Equal("notes", submission.Note);
    }

    [Fact]
    public void Submit_MarksLateOnlyAfterDueTime()
    {
        Assert.False(Published(Member).Submit(Member, null, "https://x.dev", null, Due).IsLate);
        Assert.True(Published(Member).Submit(Member, null, "https://x.dev", null, Due.AddSeconds(1)).IsLate);
    }

    [Fact]
    public void Resubmit_ReplacesTheSingleSubmission_AfterChangesRequested()
    {
        var assignment = Published(Member);
        var first = assignment.Submit(Member, null, "https://x.dev/v1", null, Due.AddDays(-2));
        first.Review(false, "Add tests", Manager, Due.AddDays(-1));
        Assert.Equal(AssignmentSubmissionStatus.ChangesRequested, first.Status);

        var second = assignment.Submit(Member, null, "https://x.dev/v2", null, Due.AddDays(1));

        Assert.Same(first, second);
        Assert.Single(assignment.Submissions);
        Assert.Equal("https://x.dev/v2", second.Url);
        Assert.True(second.IsLate);
        Assert.Equal(AssignmentSubmissionStatus.Submitted, second.Status);
    }

    [Fact]
    public void Review_ApprovedSubmissionIsLocked()
    {
        var assignment = Published(Member);
        var submission = assignment.Submit(Member, null, "https://x.dev", null, Due);
        submission.Review(true, null, Manager, Due);

        Assert.Equal(AssignmentSubmissionStatus.Approved, submission.Status);
        Assert.Throws<InvalidOperationException>(() => submission.Review(false, "Again", Manager, Due));
        Assert.Throws<InvalidOperationException>(() => assignment.Submit(Member, null, "https://x.dev/v2", null, Due));
    }

    [Fact]
    public void Review_RequestChangesNeedsANote_AndOnlyFromSubmitted()
    {
        var submission = Published(Member).Submit(Member, null, "https://x.dev", null, Due);
        Assert.Throws<ArgumentException>(() => submission.Review(false, " ", Manager, Due));

        submission.Review(false, "Fix the README", Manager, Due);
        Assert.Throws<InvalidOperationException>(() => submission.Review(true, null, Manager, Due));
    }
}
