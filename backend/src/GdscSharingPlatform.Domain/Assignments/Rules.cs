namespace GdscSharingPlatform.Domain.Assignments;

internal static class Rules
{
    public static Guid RequiredId(Guid id, string name) =>
        id == Guid.Empty ? throw new ArgumentException("A valid id is required.", name) : id;

    public static string Required(string? value, int max, string name) =>
        Optional(value, max, name) ?? throw new ArgumentException("A value is required.", name);

    public static string? Optional(string? value, int max, string name)
    {
        if (string.IsNullOrWhiteSpace(value)) return null;
        var trimmed = value.Trim();
        return trimmed.Length > max ? throw new ArgumentOutOfRangeException(name) : trimmed;
    }
}
