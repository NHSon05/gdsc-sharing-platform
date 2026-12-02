using System;
using Microsoft.EntityFrameworkCore.Migrations;

#nullable disable

namespace GdscSharingPlatform.Infrastructure.Persistence.Migrations
{
    /// <inheritdoc />
    public partial class AddContentReportsAndDirectPublish : Migration
    {
        /// <inheritdoc />
        protected override void Up(MigrationBuilder migrationBuilder)
        {
            // The review step is gone: posts waiting for review (PendingReview = 1) or rejected (Rejected = 3) go back
            // to Draft (0) so authors publish them themselves instead of unreviewed posts going live automatically.
            migrationBuilder.Sql("UPDATE gdsc.\"SharingContents\" SET \"Status\" = 0, \"Version\" = \"Version\" + 1 WHERE \"Status\" IN (1, 3);");

            migrationBuilder.CreateTable(
                name: "ContentReports",
                schema: "gdsc",
                columns: table => new
                {
                    Id = table.Column<Guid>(type: "uuid", nullable: false),
                    SharingContentId = table.Column<Guid>(type: "uuid", nullable: false),
                    ReporterUserId = table.Column<Guid>(type: "uuid", nullable: false),
                    Reason = table.Column<int>(type: "integer", nullable: false),
                    Details = table.Column<string>(type: "character varying(2000)", maxLength: 2000, nullable: true),
                    Status = table.Column<int>(type: "integer", nullable: false),
                    HandledByUserId = table.Column<Guid>(type: "uuid", nullable: true),
                    HandledAtUtc = table.Column<DateTimeOffset>(type: "timestamp with time zone", nullable: true),
                    CreatedAtUtc = table.Column<DateTimeOffset>(type: "timestamp with time zone", nullable: false),
                    UpdatedAtUtc = table.Column<DateTimeOffset>(type: "timestamp with time zone", nullable: true)
                },
                constraints: table =>
                {
                    table.PrimaryKey("PK_ContentReports", x => x.Id);
                    table.ForeignKey(
                        name: "FK_ContentReports_SharingContents_SharingContentId",
                        column: x => x.SharingContentId,
                        principalSchema: "gdsc",
                        principalTable: "SharingContents",
                        principalColumn: "Id",
                        onDelete: ReferentialAction.Restrict);
                    table.ForeignKey(
                        name: "FK_ContentReports_Users_HandledByUserId",
                        column: x => x.HandledByUserId,
                        principalSchema: "gdsc",
                        principalTable: "Users",
                        principalColumn: "Id",
                        onDelete: ReferentialAction.Restrict);
                    table.ForeignKey(
                        name: "FK_ContentReports_Users_ReporterUserId",
                        column: x => x.ReporterUserId,
                        principalSchema: "gdsc",
                        principalTable: "Users",
                        principalColumn: "Id",
                        onDelete: ReferentialAction.Restrict);
                });

            migrationBuilder.CreateIndex(
                name: "IX_ContentReports_HandledByUserId",
                schema: "gdsc",
                table: "ContentReports",
                column: "HandledByUserId");

            migrationBuilder.CreateIndex(
                name: "IX_ContentReports_ReporterUserId",
                schema: "gdsc",
                table: "ContentReports",
                column: "ReporterUserId");

            migrationBuilder.CreateIndex(
                name: "IX_ContentReports_SharingContentId_ReporterUserId",
                schema: "gdsc",
                table: "ContentReports",
                columns: new[] { "SharingContentId", "ReporterUserId" },
                unique: true,
                filter: "\"Status\" = 0");

            migrationBuilder.CreateIndex(
                name: "IX_ContentReports_Status_CreatedAtUtc",
                schema: "gdsc",
                table: "ContentReports",
                columns: new[] { "Status", "CreatedAtUtc" });
        }

        /// <inheritdoc />
        protected override void Down(MigrationBuilder migrationBuilder)
        {
            migrationBuilder.DropTable(
                name: "ContentReports",
                schema: "gdsc");
        }
    }
}
