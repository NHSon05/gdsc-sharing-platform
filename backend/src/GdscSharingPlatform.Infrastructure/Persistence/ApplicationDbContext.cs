using GdscSharingPlatform.Domain.Departments;
using GdscSharingPlatform.Domain.Memberships;
using GdscSharingPlatform.Domain.Roadmaps;
using GdscSharingPlatform.Domain.Sharing;
using GdscSharingPlatform.Infrastructure.Identity;
using Microsoft.AspNetCore.Identity;
using Microsoft.AspNetCore.Identity.EntityFrameworkCore;
using Microsoft.EntityFrameworkCore;

namespace GdscSharingPlatform.Infrastructure.Persistence;

public class ApplicationDbContext(
    DbContextOptions<ApplicationDbContext> options)
    : IdentityDbContext<
        ApplicationUser,
        IdentityRole<Guid>,
        Guid>(options)
{
    [DbFunction("search_text", "gdsc")]
    public static string SearchText(string value) => throw new NotSupportedException();

    [DbFunction("search_distance", "gdsc")]
    public static double SearchDistance(string value, string query) => throw new NotSupportedException();

    public DbSet<GdscSharingPlatform.Domain.Interviews.InterviewQuestion> InterviewQuestions => Set<GdscSharingPlatform.Domain.Interviews.InterviewQuestion>();
    public DbSet<Department> Departments =>
        Set<Department>();

    public DbSet<RefreshToken> RefreshTokens =>
        Set<RefreshToken>();

    public DbSet<ClubGeneration> ClubGenerations =>
        Set<ClubGeneration>();

    public DbSet<ClubRole> ClubRoles =>
        Set<ClubRole>();

    public DbSet<ClubMembership> ClubMemberships =>
        Set<ClubMembership>();

    public DbSet<DepartmentMembership> DepartmentMemberships =>
        Set<DepartmentMembership>();

    public DbSet<RoleAssignment> RoleAssignments =>
        Set<RoleAssignment>();


    public DbSet<RoadmapCategory> RoadmapCategories => Set<RoadmapCategory>();

    public DbSet<Roadmap> Roadmaps => Set<Roadmap>();

    public DbSet<RoadmapNode> RoadmapNodes => Set<RoadmapNode>();

    public DbSet<RoadmapEdge> RoadmapEdges => Set<RoadmapEdge>();

    public DbSet<LearningResource> LearningResources => Set<LearningResource>();

    public DbSet<SharingContent> SharingContents => Set<SharingContent>();
    public DbSet<SharingContentAuthor> SharingContentAuthors => Set<SharingContentAuthor>();
    public DbSet<SharingResource> SharingResources => Set<SharingResource>();
    public DbSet<SharingTag> SharingTags => Set<SharingTag>();
    public DbSet<SharingContentTag> SharingContentTags => Set<SharingContentTag>();
    public DbSet<SharingSchedule> SharingSchedules => Set<SharingSchedule>();
    public DbSet<SharingSchedulePresenter> SharingSchedulePresenters => Set<SharingSchedulePresenter>();
    public DbSet<SharingScheduleContent> SharingScheduleContents => Set<SharingScheduleContent>();
    public DbSet<SharingScheduleAudienceGeneration> SharingScheduleAudienceGenerations => Set<SharingScheduleAudienceGeneration>();
    public DbSet<SharingScheduleAudienceDepartment> SharingScheduleAudienceDepartments => Set<SharingScheduleAudienceDepartment>();
    public DbSet<SharingScheduleAudienceRole> SharingScheduleAudienceRoles => Set<SharingScheduleAudienceRole>();
    public DbSet<ContentLike> ContentLikes => Set<ContentLike>();
    public DbSet<SavedContent> SavedContents => Set<SavedContent>();
    public DbSet<ContentReport> ContentReports => Set<ContentReport>();
    public DbSet<ContentComment> ContentComments => Set<ContentComment>();
    public DbSet<ScheduleRsvp> ScheduleRsvps => Set<ScheduleRsvp>();
    public DbSet<Notification> Notifications => Set<Notification>();
    public DbSet<OutboxMessage> OutboxMessages => Set<OutboxMessage>();
    public DbSet<GdscSharingPlatform.Domain.Assignments.Assignment> Assignments => Set<GdscSharingPlatform.Domain.Assignments.Assignment>();
    public DbSet<GdscSharingPlatform.Domain.Assignments.AssignmentAssignee> AssignmentAssignees => Set<GdscSharingPlatform.Domain.Assignments.AssignmentAssignee>();
    public DbSet<GdscSharingPlatform.Domain.Assignments.AssignmentSubmission> AssignmentSubmissions => Set<GdscSharingPlatform.Domain.Assignments.AssignmentSubmission>();
    public DbSet<GdscSharingPlatform.Domain.Assignments.DepartmentAssigner> DepartmentAssigners => Set<GdscSharingPlatform.Domain.Assignments.DepartmentAssigner>();

    protected override void OnModelCreating(
        ModelBuilder builder)
    {
        base.OnModelCreating(builder);

        // 1. Cấu hình Schema mặc định trong cơ sở dữ liệu
        builder.HasDefaultSchema("gdsc");

        // 2. Đổi tên các bảng mặc định của ASP.NET Core Identity thành tên ngắn gọn, chuẩn REST
        builder.Entity<ApplicationUser>().ToTable("Users");
        builder.Entity<IdentityRole<Guid>>().ToTable("Roles");
        builder.Entity<IdentityUserRole<Guid>>().ToTable("UserRoles");
        builder.Entity<IdentityUserClaim<Guid>>().ToTable("UserClaims");
        builder.Entity<IdentityUserLogin<Guid>>().ToTable("UserLogins");
        builder.Entity<IdentityRoleClaim<Guid>>().ToTable("RoleClaims");
        builder.Entity<IdentityUserToken<Guid>>().ToTable("UserTokens");

        // 3. Tự động quét và nạp toàn bộ cấu hình chi tiết từ các file IEntityTypeConfiguration<T>
        builder.ApplyConfigurationsFromAssembly(
            typeof(ApplicationDbContext).Assembly);
    }
}
