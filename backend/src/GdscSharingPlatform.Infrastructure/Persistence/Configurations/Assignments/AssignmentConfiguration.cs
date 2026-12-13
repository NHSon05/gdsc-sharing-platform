using GdscSharingPlatform.Domain.Assignments;
using GdscSharingPlatform.Domain.Departments;
using GdscSharingPlatform.Domain.Roadmaps;
using GdscSharingPlatform.Domain.Sharing;
using GdscSharingPlatform.Infrastructure.Identity;
using Microsoft.EntityFrameworkCore;
using Microsoft.EntityFrameworkCore.Metadata.Builders;

namespace GdscSharingPlatform.Infrastructure.Persistence.Configurations.Assignments;

public sealed class AssignmentConfiguration : IEntityTypeConfiguration<Assignment>
{
    public void Configure(EntityTypeBuilder<Assignment> b)
    {
        b.ToTable("Assignments", t => t.HasCheckConstraint("CK_Assignments_Status", "\"Status\" IN (0,1,2)"));
        b.HasKey(x => x.Id);
        b.Property(x => x.Title).HasMaxLength(Assignment.MaxTitleLength).IsRequired();
        b.Property(x => x.Instructions).HasColumnType("text");
        b.Property(x => x.Status).HasConversion<int>().IsRequired();
        b.Property(x => x.Version).IsConcurrencyToken().IsRequired();
        b.HasIndex(x => new { x.DepartmentId, x.Status });
        b.HasIndex(x => x.RoadmapNodeId).HasFilter("\"RoadmapNodeId\" IS NOT NULL");
        b.HasOne<Department>().WithMany().HasForeignKey(x => x.DepartmentId).OnDelete(DeleteBehavior.Restrict);
        b.HasOne<RoadmapNode>().WithMany().HasForeignKey(x => x.RoadmapNodeId).OnDelete(DeleteBehavior.SetNull);
        b.HasOne<ApplicationUser>().WithMany().HasForeignKey(x => x.CreatedByUserId).OnDelete(DeleteBehavior.Restrict);
    }
}

public sealed class DepartmentAssignerConfiguration : IEntityTypeConfiguration<DepartmentAssigner>
{
    public void Configure(EntityTypeBuilder<DepartmentAssigner> b)
    {
        b.ToTable("DepartmentAssigners");
        b.HasKey(x => new { x.DepartmentId, x.UserId });
        b.HasIndex(x => x.UserId);
        b.HasOne<Department>().WithMany().HasForeignKey(x => x.DepartmentId).OnDelete(DeleteBehavior.Restrict);
        b.HasOne<ApplicationUser>().WithMany().HasForeignKey(x => x.UserId).OnDelete(DeleteBehavior.Restrict);
        b.HasOne<ApplicationUser>().WithMany().HasForeignKey(x => x.GrantedByUserId).OnDelete(DeleteBehavior.Restrict);
    }
}

public sealed class AssignmentAssigneeConfiguration : IEntityTypeConfiguration<AssignmentAssignee>
{
    public void Configure(EntityTypeBuilder<AssignmentAssignee> b)
    {
        b.ToTable("AssignmentAssignees");
        b.HasKey(x => new { x.AssignmentId, x.UserId });
        b.HasIndex(x => x.UserId);
        b.HasOne<Assignment>().WithMany(x => x.Assignees).HasForeignKey(x => x.AssignmentId).OnDelete(DeleteBehavior.Cascade);
        b.HasOne<ApplicationUser>().WithMany().HasForeignKey(x => x.UserId).OnDelete(DeleteBehavior.Restrict);
        b.HasOne<ApplicationUser>().WithMany().HasForeignKey(x => x.AssignedByUserId).OnDelete(DeleteBehavior.Restrict);
    }
}

public sealed class AssignmentSubmissionConfiguration : IEntityTypeConfiguration<AssignmentSubmission>
{
    public void Configure(EntityTypeBuilder<AssignmentSubmission> b)
    {
        b.ToTable("AssignmentSubmissions", t =>
        {
            t.HasCheckConstraint("CK_AssignmentSubmissions_Status", "\"Status\" IN (0,1,2)");
            t.HasCheckConstraint("CK_AssignmentSubmissions_Work", "\"SharingContentId\" IS NOT NULL OR \"Url\" IS NOT NULL");
        });
        b.HasKey(x => x.Id);
        b.Property(x => x.Url).HasMaxLength(AssignmentSubmission.MaxUrlLength);
        b.Property(x => x.Note).HasMaxLength(AssignmentSubmission.MaxNoteLength);
        b.Property(x => x.ReviewNote).HasMaxLength(AssignmentSubmission.MaxNoteLength);
        b.Property(x => x.Status).HasConversion<int>().IsRequired();
        b.Property(x => x.Version).IsConcurrencyToken().IsRequired();
        // One submission per member; concurrent first submissions hit this constraint.
        b.HasIndex(x => new { x.AssignmentId, x.UserId }).IsUnique();
        b.HasIndex(x => new { x.AssignmentId, x.Status });
        b.HasOne<Assignment>().WithMany(x => x.Submissions).HasForeignKey(x => x.AssignmentId).OnDelete(DeleteBehavior.Restrict);
        // Only assignees submit, and an assignee with a submission cannot be removed.
        b.HasOne<AssignmentAssignee>().WithMany().HasForeignKey(x => new { x.AssignmentId, x.UserId }).OnDelete(DeleteBehavior.Restrict);
        b.HasOne<ApplicationUser>().WithMany().HasForeignKey(x => x.UserId).OnDelete(DeleteBehavior.Restrict);
        b.HasOne<SharingContent>().WithMany().HasForeignKey(x => x.SharingContentId).OnDelete(DeleteBehavior.Restrict);
        b.HasOne<ApplicationUser>().WithMany().HasForeignKey(x => x.ReviewedByUserId).OnDelete(DeleteBehavior.Restrict);
    }
}
