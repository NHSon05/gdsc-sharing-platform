using System;
using Microsoft.EntityFrameworkCore.Migrations;

#nullable disable

namespace GdscSharingPlatform.Infrastructure.Persistence.Migrations
{
    /// <inheritdoc />
    public partial class AddSharingComposer : Migration
    {
        /// <inheritdoc />
        protected override void Up(MigrationBuilder migrationBuilder)
        {
            migrationBuilder.AddColumn<string>(
                name: "CoverImageUrl",
                schema: "gdsc",
                table: "SharingSchedules",
                type: "character varying(2048)",
                maxLength: 2048,
                nullable: true);

            migrationBuilder.AddColumn<string>(
                name: "RegistrationUrl",
                schema: "gdsc",
                table: "SharingSchedules",
                type: "character varying(2048)",
                maxLength: 2048,
                nullable: true);

            migrationBuilder.AddColumn<string>(
                name: "ResourceUrl",
                schema: "gdsc",
                table: "SharingSchedules",
                type: "character varying(2048)",
                maxLength: 2048,
                nullable: true);

            migrationBuilder.CreateTable(
                name: "SharingScheduleAudienceRoles",
                schema: "gdsc",
                columns: table => new
                {
                    SharingScheduleId = table.Column<Guid>(type: "uuid", nullable: false),
                    ClubRoleId = table.Column<Guid>(type: "uuid", nullable: false)
                },
                constraints: table =>
                {
                    table.PrimaryKey("PK_SharingScheduleAudienceRoles", x => new { x.SharingScheduleId, x.ClubRoleId });
                    table.ForeignKey(
                        name: "FK_SharingScheduleAudienceRoles_ClubRoles_ClubRoleId",
                        column: x => x.ClubRoleId,
                        principalSchema: "gdsc",
                        principalTable: "ClubRoles",
                        principalColumn: "Id",
                        onDelete: ReferentialAction.Restrict);
                    table.ForeignKey(
                        name: "FK_SharingScheduleAudienceRoles_SharingSchedules_SharingSchedu~",
                        column: x => x.SharingScheduleId,
                        principalSchema: "gdsc",
                        principalTable: "SharingSchedules",
                        principalColumn: "Id",
                        onDelete: ReferentialAction.Restrict);
                });

            migrationBuilder.CreateIndex(
                name: "IX_SharingScheduleAudienceRoles_ClubRoleId",
                schema: "gdsc",
                table: "SharingScheduleAudienceRoles",
                column: "ClubRoleId");
        }

        /// <inheritdoc />
        protected override void Down(MigrationBuilder migrationBuilder)
        {
            migrationBuilder.DropTable(
                name: "SharingScheduleAudienceRoles",
                schema: "gdsc");

            migrationBuilder.DropColumn(
                name: "CoverImageUrl",
                schema: "gdsc",
                table: "SharingSchedules");

            migrationBuilder.DropColumn(
                name: "RegistrationUrl",
                schema: "gdsc",
                table: "SharingSchedules");

            migrationBuilder.DropColumn(
                name: "ResourceUrl",
                schema: "gdsc",
                table: "SharingSchedules");
        }
    }
}
