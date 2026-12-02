using System;
using Microsoft.EntityFrameworkCore.Migrations;

#nullable disable

namespace LetsPlayDarts.Infrastructure.Migrations
{
    /// <inheritdoc />
    public partial class TabletPaket2 : Migration
    {
        /// <inheritdoc />
        protected override void Up(MigrationBuilder migrationBuilder)
        {
            migrationBuilder.AddColumn<bool>(
                name: "AutoCloseNoticeAcknowledged",
                table: "Games",
                type: "INTEGER",
                nullable: false,
                defaultValue: false);

            migrationBuilder.AddColumn<bool>(
                name: "AutoClosed",
                table: "Games",
                type: "INTEGER",
                nullable: false,
                defaultValue: false);

            migrationBuilder.AddColumn<DateTime>(
                name: "ClosedAt",
                table: "Games",
                type: "TEXT",
                nullable: true);

            migrationBuilder.AddColumn<DateTime>(
                name: "FinishedAt",
                table: "Games",
                type: "TEXT",
                nullable: true);

            migrationBuilder.AddColumn<string>(
                name: "EditedRoundIndexes",
                table: "GameEntry",
                type: "TEXT",
                nullable: false,
                defaultValue: "[]");

            migrationBuilder.AddColumn<string>(
                name: "LastPlayerIds",
                table: "Boards",
                type: "TEXT",
                nullable: false,
                defaultValue: "[]");

            // Spiele, die vor diesem Update schon fertig waren, gelten als
            // abgeschlossen – sonst würden sie nach dem Update aus der
            // Rangliste verschwinden (P2-14 zählt nur abgeschlossene Spiele).
            // Status 1 = GameStatus.Finished.
            migrationBuilder.Sql("UPDATE \"Games\" SET \"ClosedAt\" = \"StartedAt\", \"FinishedAt\" = \"StartedAt\" WHERE \"Status\" = 1;");
        }

        /// <inheritdoc />
        protected override void Down(MigrationBuilder migrationBuilder)
        {
            migrationBuilder.DropColumn(
                name: "AutoCloseNoticeAcknowledged",
                table: "Games");

            migrationBuilder.DropColumn(
                name: "AutoClosed",
                table: "Games");

            migrationBuilder.DropColumn(
                name: "ClosedAt",
                table: "Games");

            migrationBuilder.DropColumn(
                name: "FinishedAt",
                table: "Games");

            migrationBuilder.DropColumn(
                name: "EditedRoundIndexes",
                table: "GameEntry");

            migrationBuilder.DropColumn(
                name: "LastPlayerIds",
                table: "Boards");
        }
    }
}
