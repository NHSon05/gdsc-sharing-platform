using FluentValidation;
using GdscSharingPlatform.Application.Features.Sharing;
using GdscSharingPlatform.Domain.Assignments;

namespace GdscSharingPlatform.Application.Features.Assignments;

public sealed class AssignmentQueryValidator : AbstractValidator<AssignmentQuery>
{
    public AssignmentQueryValidator()
    {
        RuleFor(x => x.Page).InclusiveBetween(1, 100_000);
        RuleFor(x => x.PageSize).InclusiveBetween(1, 100);
        RuleFor(x => x.State).Must(x => x is null or "todo" or "submitted" or "approved");
        RuleFor(x => x.Status).IsInEnum();
        RuleFor(x => x.DepartmentId).NotEqual(Guid.Empty);
    }
}

public sealed class CreateAssignmentValidator : AbstractValidator<CreateAssignmentRequest>
{
    public CreateAssignmentValidator()
    {
        RuleFor(x => x.DepartmentId).NotEmpty();
        RuleFor(x => x.Title).NotEmpty().MaximumLength(Assignment.MaxTitleLength);
        RuleFor(x => x.Instructions).MaximumLength(Assignment.MaxInstructionsLength);
        RuleFor(x => x.RoadmapNodeId).NotEqual(Guid.Empty);
        RuleFor(x => x.DueAtUtc).NotEmpty();
        RuleFor(x => x.AssigneeIds).NotNull();
        RuleForEach(x => x.AssigneeIds).NotEmpty();
    }
}

public sealed class SubmitAssignmentValidator : AbstractValidator<SubmitAssignmentRequest>
{
    public SubmitAssignmentValidator()
    {
        RuleFor(x => x.SharingContentId).NotEqual(Guid.Empty);
        RuleFor(x => x.Url).NotEmpty().When(x => x.SharingContentId is null);
        RuleFor(x => x.Url).MaximumLength(AssignmentSubmission.MaxUrlLength)
            .Must(url => string.IsNullOrWhiteSpace(url) || SharingRules.HttpUrl(url))
            .WithMessage("Use an HTTP or HTTPS link.");
        RuleFor(x => x.Note).MaximumLength(AssignmentSubmission.MaxNoteLength);
    }
}

public sealed class ReviewSubmissionValidator : AbstractValidator<ReviewSubmissionRequest>
{
    public ReviewSubmissionValidator()
    {
        RuleFor(x => x.Decision).Must(x => x is "Approve" or "RequestChanges");
        RuleFor(x => x.Note).MaximumLength(AssignmentSubmission.MaxNoteLength);
        RuleFor(x => x.Note).NotEmpty().When(x => x.Decision == "RequestChanges");
    }
}
