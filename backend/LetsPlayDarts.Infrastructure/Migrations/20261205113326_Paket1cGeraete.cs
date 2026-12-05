using System;
using Microsoft.EntityFrameworkCore.Migrations;

#nullable disable

namespace LetsPlayDarts.Infrastructure.Migrations
{
    /// <inheritdoc />
    public partial class Paket1cGeraete : Migration
    {
        /// <inheritdoc />
        protected override void Up(MigrationBuilder migrationBuilder)
        {
            migrationBuilder.CreateTable(
                name: "DeviceConnectionLogs",
                columns: table => new
                {
                    Id = table.Column<Guid>(type: "TEXT", nullable: false),
                    EventId = table.Column<Guid>(type: "TEXT", nullable: false),
                    BoardId = table.Column<Guid>(type: "TEXT", nullable: false),
                    ClientDeviceId = table.Column<Guid>(type: "TEXT", nullable: false),
                    Type = table.Column<int>(type: "INTEGER", nullable: false),
                    DisconnectedAt = table.Column<DateTime>(type: "TEXT", nullable: false),
                    ReconnectedAt = table.Column<DateTime>(type: "TEXT", nullable: true)
                },
                constraints: table =>
                {
                    table.PrimaryKey("PK_DeviceConnectionLogs", x => x.Id);
                });

            migrationBuilder.CreateIndex(
                name: "IX_DeviceConnectionLogs_ClientDeviceId",
                table: "DeviceConnectionLogs",
                column: "ClientDeviceId");

            migrationBuilder.CreateIndex(
                name: "IX_DeviceConnectionLogs_EventId_DisconnectedAt",
                table: "DeviceConnectionLogs",
                columns: new[] { "EventId", "DisconnectedAt" });
        }

        /// <inheritdoc />
        protected override void Down(MigrationBuilder migrationBuilder)
        {
            migrationBuilder.DropTable(
                name: "DeviceConnectionLogs");
        }
    }
}
