using System;
using Microsoft.EntityFrameworkCore.Migrations;

#nullable disable

namespace LetsPlayDarts.Infrastructure.Migrations
{
    /// <inheritdoc />
    public partial class Paket3Laufzeile : Migration
    {
        /// <inheritdoc />
        protected override void Up(MigrationBuilder migrationBuilder)
        {
            migrationBuilder.AddColumn<bool>(
                name: "Paused",
                table: "LeinwandSettings",
                type: "INTEGER",
                nullable: false,
                defaultValue: false);

            migrationBuilder.AddColumn<Guid>(
                name: "AnnouncementId",
                table: "Events",
                type: "TEXT",
                nullable: true);

            migrationBuilder.AddColumn<int>(
                name: "AnnouncementRepeat",
                table: "Events",
                type: "INTEGER",
                nullable: true);

            migrationBuilder.AddColumn<DateTime>(
                name: "AnnouncementStartedAt",
                table: "Events",
                type: "TEXT",
                nullable: true);

            migrationBuilder.AddColumn<DateTime>(
                name: "AnnouncementTargetAt",
                table: "Events",
                type: "TEXT",
                nullable: true);

            migrationBuilder.AddColumn<string>(
                name: "AnnouncementText",
                table: "Events",
                type: "TEXT",
                nullable: true);

            migrationBuilder.AddColumn<DateTime>(
                name: "AcknowledgedAt",
                table: "DeviceConnectionLogs",
                type: "TEXT",
                nullable: true);
        }

        /// <inheritdoc />
        protected override void Down(MigrationBuilder migrationBuilder)
        {
            migrationBuilder.DropColumn(
                name: "Paused",
                table: "LeinwandSettings");

            migrationBuilder.DropColumn(
                name: "AnnouncementId",
                table: "Events");

            migrationBuilder.DropColumn(
                name: "AnnouncementRepeat",
                table: "Events");

            migrationBuilder.DropColumn(
                name: "AnnouncementStartedAt",
                table: "Events");

            migrationBuilder.DropColumn(
                name: "AnnouncementTargetAt",
                table: "Events");

            migrationBuilder.DropColumn(
                name: "AnnouncementText",
                table: "Events");

            migrationBuilder.DropColumn(
                name: "AcknowledgedAt",
                table: "DeviceConnectionLogs");
        }
    }
}
