using System.Text.RegularExpressions;

namespace GdscSharingPlatform.Application.Features.Sharing;

public static partial class SharingImageRules
{
    public const int MaxBytes = 1024 * 1024;
    public const int MaxImagesPerArticle = 8;
    public const string UploadPath = "/uploads/sharing";

    [GeneratedRegex(@"/uploads/sharing/[0-9a-f]{32}\.(?:jpg|png|webp)", RegexOptions.CultureInvariant)]
    private static partial Regex UploadedUrlPattern();

    public static bool IsUploadedUrl(string value)
    {
        var match = UploadedUrlPattern().Match(value);
        return match.Success && match.Length == value.Length;
    }

    public static bool WithinArticleLimit(string? cover, string? markdown)
    {
        var urls = new HashSet<string>(StringComparer.Ordinal);
        if (cover is not null && IsUploadedUrl(cover)) urls.Add(cover);
        foreach (Match match in UploadedUrlPattern().Matches(markdown ?? string.Empty))
        {
            urls.Add(match.Value);
            if (urls.Count > MaxImagesPerArticle) return false;
        }
        return true;
    }
}
