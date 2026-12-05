using Microsoft.EntityFrameworkCore.Migrations;

#nullable disable

namespace LetsPlayDarts.Infrastructure.Migrations
{
    /// <inheritdoc />
    public partial class Paket1bEinstellungen : Migration
    {
        /// <inheritdoc />
        protected override void Up(MigrationBuilder migrationBuilder)
        {
            migrationBuilder.AddColumn<int>(
                name: "CeremonyHoldSeconds",
                table: "Tournaments",
                type: "INTEGER",
                nullable: false,
                defaultValue: 60); // Startwert P1-21 auch für bestehende Turniere

            migrationBuilder.AddColumn<int>(
                name: "FinalPlaces",
                table: "Tournaments",
                type: "INTEGER",
                nullable: false,
                defaultValue: 16); // Startwert P1-21 auch für bestehende Turniere

            migrationBuilder.AddColumn<bool>(
                name: "SoundEnabled",
                table: "Tournaments",
                type: "INTEGER",
                nullable: false,
                defaultValue: false);

            migrationBuilder.AddColumn<string>(
                name: "Output",
                table: "LeinwandSettings",
                type: "TEXT",
                nullable: false,
                defaultValue: "TV"); // Startwert P1-21

            migrationBuilder.AddColumn<int>(
                name: "ScrollSeconds",
                table: "LeinwandSettings",
                type: "INTEGER",
                nullable: false,
                defaultValue: 8); // Startwert P1-21

            migrationBuilder.AddColumn<int>(
                name: "ScrollStepRows",
                table: "LeinwandSettings",
                type: "INTEGER",
                nullable: false,
                defaultValue: 5); // Startwert P1-21

            migrationBuilder.AddColumn<string>(
                name: "Note",
                table: "Events",
                type: "TEXT",
                nullable: true);
        }

        /// <inheritdoc />
        protected override void Down(MigrationBuilder migrationBuilder)
        {
            migrationBuilder.DropColumn(
                name: "CeremonyHoldSeconds",
                table: "Tournaments");

            migrationBuilder.DropColumn(
                name: "FinalPlaces",
                table: "Tournaments");

            migrationBuilder.DropColumn(
                name: "SoundEnabled",
                table: "Tournaments");

            migrationBuilder.DropColumn(
                name: "Output",
                table: "LeinwandSettings");

            migrationBuilder.DropColumn(
                name: "ScrollSeconds",
                table: "LeinwandSettings");

            migrationBuilder.DropColumn(
                name: "ScrollStepRows",
                table: "LeinwandSettings");

            migrationBuilder.DropColumn(
                name: "Note",
                table: "Events");
        }
    }
}
