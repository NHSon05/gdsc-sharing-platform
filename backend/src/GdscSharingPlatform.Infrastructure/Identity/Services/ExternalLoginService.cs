using System.Security.Claims;
using GdscSharingPlatform.Application.Common.Security;
using GdscSharingPlatform.Application.Features.Auth.Interfaces;
using GdscSharingPlatform.Application.Features.Auth.Models;
using GdscSharingPlatform.Domain.Enums;
using GdscSharingPlatform.Infrastructure.Persistence;
using Microsoft.AspNetCore.Identity;
using Microsoft.EntityFrameworkCore;
using Microsoft.Extensions.Logging;

namespace GdscSharingPlatform.Infrastructure.Identity.Services;

public sealed class ExternalLoginService(
    ApplicationDbContext dbContext,
    UserManager<ApplicationUser> userManager,
    IUserSessionService sessionService,
    ILogger<ExternalLoginService> logger) : IExternalLoginService
{
    public const string GoogleEnrollmentClaimType = "gdsc:google-enrollment";

    public async Task<AuthResponse> LoginAsync(
        VerifiedExternalIdentity identity,
        string? ipAddress,
        string? userAgent,
        CancellationToken cancellationToken)
    {
        if (identity.Provider != "Google" ||
            string.IsNullOrWhiteSpace(identity.Subject))
        {
            throw new ExternalLoginException(
                "external_identity_invalid");
        }

        // PostgreSQL: tạo user, gán role, liên kết và lưu phiên
        // cùng thành công hoặc cùng rollback.
        // InMemory tests do not model transactions or relational constraints.
        await using var transaction = dbContext.Database.IsRelational()
            ? await dbContext.Database.BeginTransactionAsync(cancellationToken)
            : null;

        var user = await userManager.FindByLoginAsync(
            identity.Provider,
            identity.Subject);

        var isNewUser = false;

        if (user is null)
        {
            if (string.IsNullOrWhiteSpace(identity.Email) ||
                !identity.EmailVerified)
            {
                throw new ExternalLoginException(
                    "verified_email_required");
            }

            var email = identity.Email.Trim();

            var existingUser = await userManager.FindByEmailAsync(email);
            Claim? enrollment = null;

            if (existingUser is not null)
            {
                await RequireAvailableAsync(existingUser);
                enrollment = await FindEnrollmentAsync(existingUser, email)
                    ?? throw new ExternalLoginException("account_link_required");
                existingUser.EmailConfirmed = true;
                user = existingUser;
            }
            else
            {
                var fullName = identity.DisplayName?.Trim();
                if (string.IsNullOrWhiteSpace(fullName)) fullName = "Thành viên";

                user = new ApplicationUser
                {
                    Id = Guid.NewGuid(),
                    UserName = email,
                    Email = email,
                    EmailConfirmed = true,
                    FullName = fullName.Length > 150 ? fullName[..150] : fullName,
                    Status = UserStatus.Active
                };

                EnsureSucceeded(await userManager.CreateAsync(user), "user_creation_failed");
                EnsureSucceeded(await userManager.AddToRoleAsync(user, RoleNames.Member), "member_role_assignment_failed");
                isNewUser = true;
            }

            EnsureSucceeded(await userManager.AddLoginAsync(user,
                new UserLoginInfo(identity.Provider, identity.Subject, identity.Provider)), "external_link_failed");
            if (enrollment is not null)
                EnsureSucceeded(await userManager.RemoveClaimAsync(user, enrollment), "external_link_failed");
        }
        else
        {
            await RequireAvailableAsync(user);
        }

        // Import only when empty, preserving avatars chosen in the GDSC profile.
        // Session creation persists this tracked change in the same transaction.
        if (string.IsNullOrWhiteSpace(user.AvatarUrl))
        {
            user.AvatarUrl = ValidatedAvatarUrl(identity.AvatarUrl);
        }

        var response = await sessionService.CreateAsync(
            user,
            ipAddress,
            userAgent,
            cancellationToken);

        if (transaction is not null)
        {
            await transaction.CommitAsync(cancellationToken);
        }

        logger.LogInformation(
            "External login succeeded. Provider {Provider}, " +
            "UserId {UserId}, NewUser {NewUser}.",
            identity.Provider,
            user.Id,
            isNewUser);

        return response;
    }

    private async Task RequireAvailableAsync(ApplicationUser user)
    {
        if (user.IsDeleted || user.Status != UserStatus.Active || await userManager.IsLockedOutAsync(user))
            throw new ExternalLoginException("account_unavailable");
    }

    private async Task<Claim?> FindEnrollmentAsync(ApplicationUser user, string verifiedEmail)
    {
        // Only explicitly provisioned, passwordless Gmail accounts may link this way.
        if (user.PasswordHash is not null || !verifiedEmail.EndsWith("@gmail.com", StringComparison.OrdinalIgnoreCase))
            return null;

        var normalizedEmail = userManager.NormalizeEmail(verifiedEmail);
        var claim = (await userManager.GetClaimsAsync(user)).FirstOrDefault(candidate =>
            candidate.Type == GoogleEnrollmentClaimType && candidate.Value == normalizedEmail);
        if (claim is null || (await userManager.GetLoginsAsync(user)).Count != 0)
            return null;

        var roles = await userManager.GetRolesAsync(user);
        return roles.Contains(RoleNames.Member) && !roles.Contains(RoleNames.Admin) ? claim : null;
    }

    private static string? ValidatedAvatarUrl(string? value)
    {
        // Optional metadata must never prevent login. Never download provider images here.
        var candidate = value?.Trim();
        if (string.IsNullOrEmpty(candidate) || candidate.Length > 2048 ||
            candidate.Any(char.IsControl) ||
            !Uri.TryCreate(candidate, UriKind.Absolute, out var uri) ||
            uri.Scheme != Uri.UriSchemeHttps || !uri.IsDefaultPort ||
            !string.IsNullOrEmpty(uri.UserInfo) || !string.IsNullOrEmpty(uri.Fragment) ||
            uri.HostNameType != UriHostNameType.Dns || uri.IsLoopback)
        {
            return null;
        }

        return uri.AbsoluteUri.Length <= 2048 ? uri.AbsoluteUri : null;
    }

    private static void EnsureSucceeded(
        IdentityResult result,
        string errorCode)
    {
        if (!result.Succeeded)
        {
            throw new ExternalLoginException(errorCode);
        }
    }
}
