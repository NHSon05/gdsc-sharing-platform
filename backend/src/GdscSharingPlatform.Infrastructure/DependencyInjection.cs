using GdscSharingPlatform.Application.Features.Roadmaps.Interfaces;
using GdscSharingPlatform.Infrastructure.Services.Roadmaps;
using GdscSharingPlatform.Application.Common.Interfaces;
using GdscSharingPlatform.Application.Common.Security;
using GdscSharingPlatform.Application.Features.Auth.Interfaces;
using GdscSharingPlatform.Application.Features.Memberships.Interfaces;
using GdscSharingPlatform.Application.Features.Profile.Interfaces;
using GdscSharingPlatform.Application.Features.Search;
using GdscSharingPlatform.Domain.Enums;
using GdscSharingPlatform.Infrastructure.Email;
using GdscSharingPlatform.Infrastructure.Identity;
using GdscSharingPlatform.Infrastructure.Identity.Options;
using GdscSharingPlatform.Infrastructure.Identity.Seeding;
using GdscSharingPlatform.Infrastructure.Identity.Services;
using GdscSharingPlatform.Infrastructure.Persistence;
using GdscSharingPlatform.Infrastructure.Persistence.Backfill;
using GdscSharingPlatform.Infrastructure.Services;
using GdscSharingPlatform.Infrastructure.Storage;
using Microsoft.AspNetCore.Identity;
using Microsoft.EntityFrameworkCore;
using Microsoft.Extensions.Configuration;
using Microsoft.Extensions.DependencyInjection;
using Microsoft.Extensions.Diagnostics.HealthChecks;
using Microsoft.Extensions.Options;
using System.Text;
using Microsoft.AspNetCore.Authentication.JwtBearer;
using Microsoft.IdentityModel.Tokens;
using Microsoft.AspNetCore.Http;
using Microsoft.AspNetCore.Mvc;

namespace GdscSharingPlatform.Infrastructure;

public static class DependencyInjection
{
    public static IServiceCollection AddInfrastructure(
        this IServiceCollection services,
        IConfiguration configuration)
    {
        var connectionString =
            configuration.GetConnectionString(
                "DefaultConnection")
            ?? throw new InvalidOperationException(
                "Connection string 'DefaultConnection' was not found.");

        services.AddDbContext<ApplicationDbContext>(
            options =>
            {
                options.UseNpgsql(connectionString);
            });

        services
            .AddHealthChecks()
            .AddDbContextCheck<ApplicationDbContext>(
                name: "postgresql",
                failureStatus: HealthStatus.Unhealthy,
                tags:
                [
                    "ready",
                    "database"
                ]
            );

        services
            .AddIdentityCore<ApplicationUser>(
                options =>
                {
                    options.User.RequireUniqueEmail = true;

                    options.Password.RequiredLength = 8;
                    options.Password.RequireDigit = true;
                    options.Password.RequireLowercase = true;
                    options.Password.RequireUppercase = true;
                    options.Password.RequireNonAlphanumeric = true;

                    options.Lockout.AllowedForNewUsers = true;
                    options.Lockout.MaxFailedAccessAttempts = 5;
                    options.Lockout.DefaultLockoutTimeSpan =
                        TimeSpan.FromMinutes(15);
                })
            .AddRoles<IdentityRole<Guid>>()
            .AddSignInManager()
            .AddEntityFrameworkStores<ApplicationDbContext>()
            .AddDefaultTokenProviders();

        services.AddJwtAuthentication(configuration);
        services.AddGoogleAuthentication(configuration);
        services.AddApplicationAuthorization();

        services
            .AddOptions<AdminSeedOptions>()
            .Bind(
                configuration.GetSection(
                    AdminSeedOptions.SectionName))
            .Validate(
                options =>
                    !options.Enabled ||
                    !string.IsNullOrWhiteSpace(options.Email),
                "SeedAdmin:Email is required.")
            .Validate(
                options =>
                    !options.Enabled ||
                    !string.IsNullOrWhiteSpace(options.Password),
                "SeedAdmin:Password is required.")
            .Validate(
                options =>
                    !options.Enabled ||
                    !string.IsNullOrWhiteSpace(options.FullName),
                "SeedAdmin:FullName is required.")
            .Validate(
                options =>
                    !options.Enabled ||
                    !string.IsNullOrWhiteSpace(
                        options.DepartmentCode),
                "SeedAdmin:DepartmentCode is required.")
            .ValidateOnStart();

        services
            .AddOptions<MemberSeedOptions>()
            .Bind(
                configuration.GetSection(
                    MemberSeedOptions.SectionName))
            .Validate(
                options =>
                    !options.Enabled ||
                    !string.IsNullOrWhiteSpace(options.Email),
                "SeedMember:Email is required.")
            .Validate(
                options =>
                    !options.Enabled ||
                    !string.IsNullOrWhiteSpace(options.Password),
                "SeedMember:Password is required.")
            .Validate(
                options =>
                    !options.Enabled ||
                    !string.IsNullOrWhiteSpace(options.FullName),
                "SeedMember:FullName is required.")
            .Validate(
                options =>
                    !options.Enabled ||
                    !string.IsNullOrWhiteSpace(
                        options.DepartmentCode),
                "SeedMember:DepartmentCode is required.")
            .ValidateOnStart();

        services.AddOptions<JwtOptions>()
            .Bind(
                configuration.GetSection(
                    JwtOptions.SectionName))
            .ValidateOnStart();

        services.AddSingleton<
            IValidateOptions<JwtOptions>,
            JwtOptionValidator>();

        services.AddHttpContextAccessor();

        services.AddSingleton<IJwtTokenGenerator, JwtTokenGenerator>();
        services.AddScoped<ICurrentUserService, CurrentUserService>();
        services.AddScoped<IAuthService, AuthService>();

        services.AddScoped<IFileStorageService, LocalFileStorageService>();
        services.AddScoped<ISharingImageStorage, LocalFileStorageService>();
        services.AddScoped<IEmailSender, LoggingEmailSender>();
        services.AddScoped<IProfileService, ProfileService>();
        services.AddScoped<ILookupService, LookupService>();
        services.AddScoped<IDepartmentService, DepartmentService>();
        services.AddScoped<IGenerationService, GenerationService>();
        services.AddScoped<IMemberMembershipService, MemberMembershipService>();
        services.AddScoped<IGlobalSearchService, GlobalSearchService>();
        services.AddScoped<IMemberDirectoryService, MemberDirectoryService>();
        services.AddScoped<IUserSessionService, UserSessionService>();
        services.AddScoped<IExternalLoginService, ExternalLoginService>();

        services.AddOptions<RoadmapStorageOptions>()
            .Bind(configuration.GetSection(RoadmapStorageOptions.SectionName))
            .Validate(x => !string.IsNullOrWhiteSpace(x.RootPath), "Roadmap storage root is required.")
            .Validate(x => x.MaxFileBytes > 0 && x.MaxFileBytes <= RoadmapStorageOptions.MaximumFileBytes,
                "Roadmap file limit must be between 1 byte and 20 MiB.")
            .ValidateOnStart();
        services.AddScoped<IFileStorage, LocalRoadmapFileStorage>();
        services.AddScoped<RoadmapOperations>();
        services.AddScoped<GdscSharingPlatform.Infrastructure.Services.Sharing.SharingOperations>();
        services.AddScoped<GdscSharingPlatform.Infrastructure.Services.Sharing.SocialOperations>();
        services.AddScoped<GdscSharingPlatform.Application.Features.Assignments.IAssignmentService, Services.Assignments.AssignmentService>();
        services.AddScoped<GdscSharingPlatform.Application.Features.Sharing.IContentInteractionService, GdscSharingPlatform.Infrastructure.Services.Sharing.ContentInteractionService>();
        services.AddScoped<GdscSharingPlatform.Application.Features.Sharing.IContentCommentService, GdscSharingPlatform.Infrastructure.Services.Sharing.ContentCommentService>();
        services.AddScoped<GdscSharingPlatform.Application.Features.Sharing.IScheduleRsvpService, GdscSharingPlatform.Infrastructure.Services.Sharing.ScheduleRsvpService>();
        services.AddScoped<GdscSharingPlatform.Application.Features.Sharing.INotificationService, GdscSharingPlatform.Infrastructure.Services.Sharing.NotificationService>();
        services.AddScoped<GdscSharingPlatform.Application.Features.Sharing.IContentReportService, GdscSharingPlatform.Infrastructure.Services.Sharing.ContentReportService>();
        services.AddOptions<GdscSharingPlatform.Infrastructure.Services.Sharing.SocialOutboxOptions>()
            .Bind(configuration.GetSection("SocialOutbox"))
            .Validate(x => x.PollSeconds > 0 && x.BatchSize is > 0 and <= 100 && x.MaxAttempts > 0
                && x.BaseDelaySeconds > 0 && x.MaxDelaySeconds >= x.BaseDelaySeconds && x.TimeoutSeconds is > 0 and <= 60,
                "Invalid outbox retry/poll settings.")
            .ValidateOnStart();
        services.AddScoped<GdscSharingPlatform.Infrastructure.Services.Sharing.OutboxDispatcher>();
        services.AddHostedService<GdscSharingPlatform.Infrastructure.Services.Sharing.OutboxWorker>();
        services.AddScoped<GdscSharingPlatform.Application.Features.Sharing.ISharingContentService, GdscSharingPlatform.Infrastructure.Services.Sharing.SharingContentService>();
        services.AddScoped<GdscSharingPlatform.Application.Features.Sharing.ISharingTagService, GdscSharingPlatform.Infrastructure.Services.Sharing.SharingTagService>();
        services.AddScoped<GdscSharingPlatform.Application.Features.Sharing.ISharingResourceService, GdscSharingPlatform.Infrastructure.Services.Sharing.SharingResourceService>();
        services.AddScoped<GdscSharingPlatform.Application.Features.Sharing.ISharingScheduleService, GdscSharingPlatform.Infrastructure.Services.Sharing.SharingScheduleService>();
        services.AddScoped<IRoadmapCategoryService, RoadmapCategoryService>();
        services.AddScoped<IRoadmapService, RoadmapService>();
        services.AddScoped<IRoadmapNodeService, RoadmapNodeService>();
        services.AddScoped<IRoadmapEdgeService, RoadmapEdgeService>();
        services.AddScoped<ILearningResourceService, LearningResourceService>();

        services.AddScoped<DatabaseSeeder>();
        services.AddScoped<GdscSharingPlatform.Application.Features.Interviews.IInterviewQuestionService, InterviewQuestionService>();
        services.AddScoped<LegacyProfileBackfillService>();

        return services;
    }

    private static IServiceCollection AddJwtAuthentication(
        this IServiceCollection services,
        IConfiguration configuration)
    {
        var jwtOptions = configuration
            .GetRequiredSection(JwtOptions.SectionName)
            .Get<JwtOptions>()
            ?? throw new InvalidOperationException(
                "JWT configuration is missing.");

        services
            .AddAuthentication(options =>
            {
                options.DefaultAuthenticateScheme =
                    JwtBearerDefaults.AuthenticationScheme;

                options.DefaultChallengeScheme =
                    JwtBearerDefaults.AuthenticationScheme;

                options.DefaultScheme =
                    JwtBearerDefaults.AuthenticationScheme;
            })
            .AddJwtBearer(options =>
            {
                // Giữ nguyên tên claim: sub, role, status...
                options.MapInboundClaims = false;

                options.RequireHttpsMetadata = false;
                options.SaveToken = false;

                options.TokenValidationParameters =
                    new TokenValidationParameters
                    {
                        ValidateIssuerSigningKey = true,
                        IssuerSigningKey = new SymmetricSecurityKey(
                            Encoding.UTF8.GetBytes(jwtOptions.SecretKey)),

                        ValidateIssuer = true,
                        ValidIssuer = jwtOptions.Issuer,

                        ValidateAudience = true,
                        ValidAudience = jwtOptions.Audience,

                        ValidateLifetime = true,
                        RequireExpirationTime = true,
                        RequireSignedTokens = true,

                        ClockSkew = TimeSpan.FromSeconds(
                            jwtOptions.ClockSkewSeconds),

                        NameClaimType = "name",
                        RoleClaimType = AuthClaimTypes.Role
                    };

                options.Events = new JwtBearerEvents
                {
                    OnMessageReceived = context =>
                    {
                        // Browser WebSocket/SSE transports cannot set Authorization headers.
                        // Never accept URL credentials on REST routes.
                        if (context.Request.Path == "/hubs/notifications"
                            && !context.Request.Headers.ContainsKey("Authorization")
                            && context.Request.Query.TryGetValue("access_token", out var accessToken))
                            context.Token = accessToken.ToString();
                        // Ưu tiên Authorization Header (Mobile/API clients), nếu không có thì đọc từ HttpOnly Cookie
                        if (string.IsNullOrEmpty(context.Token) && !context.Request.Headers.ContainsKey("Authorization") &&
                            context.Request.Cookies.TryGetValue("accessToken", out var cookieToken))
                        {
                            context.Token = cookieToken;
                        }

                        return Task.CompletedTask;
                    },

                    OnChallenge = async context =>
                    {
                        context.HandleResponse();

                        await WriteProblemAsync(
                            context.Response,
                            StatusCodes.Status401Unauthorized,
                            "Unauthorized",
                            "Access token is missing, invalid or expired.",
                            context.HttpContext.TraceIdentifier,
                            context.HttpContext.RequestAborted);
                    },

                    OnForbidden = async context =>
                    {
                        await WriteProblemAsync(
                            context.Response,
                            StatusCodes.Status403Forbidden,
                            "Forbidden",
                            "You do not have permission to access this resource.",
                            context.HttpContext.TraceIdentifier,
                            context.HttpContext.RequestAborted);
                    }
                };
            });

        return services;
    }

    private static IServiceCollection AddApplicationAuthorization(
            this IServiceCollection services)
    {
        services
            .AddAuthorizationBuilder()
            .AddPolicy(
                AuthPolicies.RequireActiveUser,
                policy =>
                {
                    policy.RequireAuthenticatedUser();

                    policy.RequireClaim(
                        AuthClaimTypes.Status,
                        UserStatus.Active.ToString());
                })
            .AddPolicy(
                AuthPolicies.AdminOnly,
                policy =>
                {
                    policy.RequireAuthenticatedUser();

                    policy.RequireClaim(
                        AuthClaimTypes.Status,
                        UserStatus.Active.ToString());

                    policy.RequireRole(RoleNames.Admin);
                })
            .AddPolicy(
                AuthPolicies.MemberOnly,
                policy =>
                {
                    policy.RequireAuthenticatedUser();

                    policy.RequireClaim(
                        AuthClaimTypes.Status,
                        UserStatus.Active.ToString());

                    policy.RequireRole(RoleNames.Member);
                });

        return services;
    }
    private static Task WriteProblemAsync(
        HttpResponse response,
        int statusCode,
        string title,
        string detail,
        string traceId,
        CancellationToken cancellationToken)
    {
        if (response.HasStarted)
        {
            return Task.CompletedTask;
        }

        response.StatusCode = statusCode;
        response.ContentType = "application/problem+json";

        var problem = new ProblemDetails
        {
            Status = statusCode,
            Title = title,
            Detail = detail
        };

        problem.Extensions["traceId"] = traceId;

        return response.WriteAsJsonAsync(
            problem,
            cancellationToken);
    }
}
