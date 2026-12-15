using GdscSharingPlatform.Application.Common.Exceptions;
using GdscSharingPlatform.Application.Features.Search;
using GdscSharingPlatform.Domain.Enums;
using GdscSharingPlatform.Infrastructure.Services.Sharing;
using Microsoft.EntityFrameworkCore;
using static GdscSharingPlatform.Infrastructure.Persistence.ApplicationDbContext;

namespace GdscSharingPlatform.Infrastructure.Services;

public sealed class GlobalSearchService(SharingOperations op) : IGlobalSearchService
{
    public async Task<IReadOnlyList<SearchResult>> SearchAsync(string query, CancellationToken cancellationToken)
    {
        var term = query.Trim();
        if (term.Length is < 2 or > 100 || term.Contains('\0'))
            throw new ApplicationValidationException("q", "Enter between 2 and 100 characters.");

        await op.RequireReaderAsync(cancellationToken);
        var members = op.Db.Users.Where(u => !u.IsDeleted && u.Status == UserStatus.Active
                && u.ClubMemberships.Any(m => m.IsActive))
            .Select(u => new Candidate
            {
                Id = u.Id, Title = u.DisplayName ?? u.FullName, Kind = "member", Detail = null, Slug = null
            });
        var blogs = op.VisibleContents().Where(c => c.Status == SharingContentStatus.Published)
            .Select(c => new Candidate { Id = c.Id, Title = c.Title, Detail = c.Summary, Slug = c.Slug, Kind = "blog" });
        var schedules = op.VisibleSchedules().Where(s => s.Status != SharingScheduleStatus.Draft
                && s.Status != SharingScheduleStatus.Cancelled)
            .Select(s => new Candidate
            {
                Id = s.Id, Title = s.Title, Detail = s.Description, Slug = null,
                Kind = s.SharingType == SharingType.Event ? "event" : "sharing"
            });

        var pattern = "%" + term.Replace("\\", "\\\\").Replace("%", "\\%").Replace("_", "\\_") + "%";
        var fuzzy = term.Length >= 4;
        IQueryable<Candidate> Best(IQueryable<Candidate> rows) => rows
            .Where(x => EF.Functions.Like(SearchText(x.Title), SearchText(pattern), "\\")
                || (x.Detail != null && EF.Functions.Like(SearchText(x.Detail), SearchText(pattern), "\\"))
                || (fuzzy && EF.Functions.TrigramsAreWordSimilar(SearchText(term), SearchText(x.Title))))
            .Select(x => new Candidate
            {
                Id = x.Id, Kind = x.Kind, Title = x.Title, Slug = x.Slug, Detail = null,
                Rank = (SearchText(x.Title) == SearchText(term) ? 0
                    : EF.Functions.Like(SearchText(x.Title), SearchText(pattern), "\\") ? 1 : 2)
                    + SearchDistance(SearchText(x.Title), SearchText(term))
            })
            .OrderBy(x => x.Rank).ThenBy(x => x.Id).Take(4);

        return await Best(members).Concat(Best(blogs))
            .Concat(Best(schedules.Where(x => x.Kind == "event")))
            .Concat(Best(schedules.Where(x => x.Kind == "sharing")))
            .OrderBy(x => x.Kind).ThenBy(x => x.Rank).ThenBy(x => x.Id)
            .Select(x => new SearchResult(x.Id, x.Kind, x.Title, x.Slug))
            .ToListAsync(cancellationToken);
    }

    private sealed class Candidate
    {
        public Guid Id { get; init; }
        public required string Kind { get; init; }
        public required string Title { get; init; }
        public required string? Detail { get; init; }
        public required string? Slug { get; init; }
        public double Rank { get; init; }
    }
}
