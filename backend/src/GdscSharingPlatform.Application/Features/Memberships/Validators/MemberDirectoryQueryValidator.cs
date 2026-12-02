using FluentValidation;
using GdscSharingPlatform.Application.Features.Memberships.Models;

namespace GdscSharingPlatform.Application.Features.Memberships.Validators;

public sealed class MemberDirectoryQueryValidator : AbstractValidator<MemberDirectoryQuery>
{
    public MemberDirectoryQueryValidator()
    {
        RuleFor(x => x.Generation).GreaterThan(0);
        RuleFor(x => x.Role).IsInEnum();
        RuleFor(x => x.Department).MaximumLength(100).Matches("^[a-z0-9]+(?:-[a-z0-9]+)*$")
            .WithMessage("Use the department slug.");
        RuleFor(x => x.GroupBy).IsInEnum();
        RuleFor(x => x.Page).InclusiveBetween(1, 100_000);
        RuleFor(x => x.PageSize).InclusiveBetween(1, 100);
    }
}
