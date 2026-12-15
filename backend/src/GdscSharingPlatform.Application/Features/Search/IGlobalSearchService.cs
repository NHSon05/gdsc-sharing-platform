namespace GdscSharingPlatform.Application.Features.Search;

public sealed record SearchResult(Guid Id, string Kind, string Title, string? Slug);

public interface IGlobalSearchService
{
    Task<IReadOnlyList<SearchResult>> SearchAsync(string query, CancellationToken cancellationToken);
}
