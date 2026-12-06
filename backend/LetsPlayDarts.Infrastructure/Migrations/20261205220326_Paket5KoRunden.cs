using System;
using Microsoft.EntityFrameworkCore.Migrations;

#nullable disable

namespace LetsPlayDarts.Infrastructure.Migrations
{
    /// <inheritdoc />
    public partial class Paket5KoRunden : Migration
    {
        /// <inheritdoc />
        protected override void Up(MigrationBuilder migrationBuilder)
        {
            migrationBuilder.DropTable(
                name: "GroupRounds");

            migrationBuilder.DropTable(
                name: "KnockoutMatches");

            migrationBuilder.DropIndex(
                name: "IX_Games_GroupRoundId",
                table: "Games");

            migrationBuilder.DropIndex(
                name: "IX_Games_KnockoutMatchId",
                table: "Games");

            migrationBuilder.DropColumn(
                name: "KnockoutPhaseOverride",
                table: "Tournaments");

            migrationBuilder.DropColumn(
                name: "GroupRoundId",
                table: "Games");

            migrationBuilder.DropColumn(
                name: "KnockoutMatchId",
                table: "Games");

            // TiebreakWinnerId (Gleichstand von Hand) entfällt; KoGameId ist eine neue Spalte (nicht umbenennen).
            migrationBuilder.DropColumn(
                name: "TiebreakWinnerId",
                table: "Games");

            migrationBuilder.AddColumn<Guid>(
                name: "KoGameId",
                table: "Games",
                type: "TEXT",
                nullable: true);

            migrationBuilder.AddColumn<int>(
                name: "DecisivePlaces",
                table: "Games",
                type: "INTEGER",
                nullable: true);

            migrationBuilder.AddColumn<int>(
                name: "LegNumber",
                table: "Games",
                type: "INTEGER",
                nullable: false,
                defaultValue: 0);

            migrationBuilder.AddColumn<string>(
                name: "ShootoutScores",
                table: "GameEntry",
                type: "TEXT",
                nullable: false,
                defaultValue: "[]");

            migrationBuilder.CreateTable(
                name: "KoGames",
                columns: table => new
                {
                    Id = table.Column<Guid>(type: "TEXT", nullable: false),
                    TournamentId = table.Column<Guid>(type: "TEXT", nullable: false),
                    RoundNumber = table.Column<int>(type: "INTEGER", nullable: false),
                    Position = table.Column<int>(type: "INTEGER", nullable: false),
                    IsThirdPlace = table.Column<bool>(type: "INTEGER", nullable: false),
                    BoardId = table.Column<Guid>(type: "TEXT", nullable: true),
                    Heat = table.Column<int>(type: "INTEGER", nullable: false),
                    Released = table.Column<bool>(type: "INTEGER", nullable: false),
                    ChangedAfterReleaseAt = table.Column<DateTime>(type: "TEXT", nullable: true),
                    ShowOnLeinwand = table.Column<bool>(type: "INTEGER", nullable: false),
                    ResultPlayerIds = table.Column<string>(type: "TEXT", nullable: false)
                },
                constraints: table =>
                {
                    table.PrimaryKey("PK_KoGames", x => x.Id);
                });

            migrationBuilder.CreateTable(
                name: "KoRounds",
                columns: table => new
                {
                    Id = table.Column<Guid>(type: "TEXT", nullable: false),
                    TournamentId = table.Column<Guid>(type: "TEXT", nullable: false),
                    Number = table.Column<int>(type: "INTEGER", nullable: false),
                    GameCount = table.Column<int>(type: "INTEGER", nullable: false),
                    AdvancePerGame = table.Column<int>(type: "INTEGER", nullable: false),
                    BestOf = table.Column<int>(type: "INTEGER", nullable: false),
                    Rounds = table.Column<int>(type: "INTEGER", nullable: false),
                    CustomName = table.Column<string>(type: "TEXT", nullable: true)
                },
                constraints: table =>
                {
                    table.PrimaryKey("PK_KoRounds", x => x.Id);
                });

            migrationBuilder.CreateTable(
                name: "KoSlot",
                columns: table => new
                {
                    Id = table.Column<Guid>(type: "TEXT", nullable: false),
                    Index = table.Column<int>(type: "INTEGER", nullable: false),
                    PlayerId = table.Column<Guid>(type: "TEXT", nullable: true),
                    SeedRank = table.Column<int>(type: "INTEGER", nullable: true),
                    SourceRound = table.Column<int>(type: "INTEGER", nullable: true),
                    SourcePosition = table.Column<int>(type: "INTEGER", nullable: true),
                    SourcePlace = table.Column<int>(type: "INTEGER", nullable: true),
                    Mark = table.Column<string>(type: "TEXT", nullable: true),
                    KoGameId = table.Column<Guid>(type: "TEXT", nullable: false)
                },
                constraints: table =>
                {
                    table.PrimaryKey("PK_KoSlot", x => x.Id);
                    table.ForeignKey(
                        name: "FK_KoSlot_KoGames_KoGameId",
                        column: x => x.KoGameId,
                        principalTable: "KoGames",
                        principalColumn: "Id",
                        onDelete: ReferentialAction.Cascade);
                });

            migrationBuilder.CreateIndex(
                name: "IX_Games_KoGameId",
                table: "Games",
                column: "KoGameId");

            migrationBuilder.CreateIndex(
                name: "IX_KoGames_TournamentId_RoundNumber",
                table: "KoGames",
                columns: new[] { "TournamentId", "RoundNumber" });

            migrationBuilder.CreateIndex(
                name: "IX_KoRounds_TournamentId_Number",
                table: "KoRounds",
                columns: new[] { "TournamentId", "Number" },
                unique: true);

            migrationBuilder.CreateIndex(
                name: "IX_KoSlot_KoGameId",
                table: "KoSlot",
                column: "KoGameId");
        }

        /// <inheritdoc />
        protected override void Down(MigrationBuilder migrationBuilder)
        {
            migrationBuilder.DropTable(
                name: "KoRounds");

            migrationBuilder.DropTable(
                name: "KoSlot");

            migrationBuilder.DropTable(
                name: "KoGames");

            migrationBuilder.DropIndex(
                name: "IX_Games_KoGameId",
                table: "Games");

            migrationBuilder.DropColumn(
                name: "DecisivePlaces",
                table: "Games");

            migrationBuilder.DropColumn(
                name: "LegNumber",
                table: "Games");

            migrationBuilder.DropColumn(
                name: "ShootoutScores",
                table: "GameEntry");

            migrationBuilder.DropColumn(
                name: "KoGameId",
                table: "Games");

            migrationBuilder.AddColumn<Guid>(
                name: "TiebreakWinnerId",
                table: "Games",
                type: "TEXT",
                nullable: true);

            migrationBuilder.AddColumn<string>(
                name: "KnockoutPhaseOverride",
                table: "Tournaments",
                type: "TEXT",
                nullable: true);

            migrationBuilder.AddColumn<Guid>(
                name: "GroupRoundId",
                table: "Games",
                type: "TEXT",
                nullable: true);

            migrationBuilder.AddColumn<Guid>(
                name: "KnockoutMatchId",
                table: "Games",
                type: "TEXT",
                nullable: true);

            migrationBuilder.CreateTable(
                name: "GroupRounds",
                columns: table => new
                {
                    Id = table.Column<Guid>(type: "TEXT", nullable: false),
                    AdvanceCount = table.Column<int>(type: "INTEGER", nullable: false),
                    AdvancingPlayerIds = table.Column<string>(type: "TEXT", nullable: false),
                    ParticipantIds = table.Column<string>(type: "TEXT", nullable: false),
                    Position = table.Column<int>(type: "INTEGER", nullable: false),
                    Round = table.Column<int>(type: "INTEGER", nullable: false),
                    TournamentId = table.Column<Guid>(type: "TEXT", nullable: false)
                },
                constraints: table =>
                {
                    table.PrimaryKey("PK_GroupRounds", x => x.Id);
                });

            migrationBuilder.CreateTable(
                name: "KnockoutMatches",
                columns: table => new
                {
                    Id = table.Column<Guid>(type: "TEXT", nullable: false),
                    BestOfLegs = table.Column<int>(type: "INTEGER", nullable: false),
                    IsThirdPlaceMatch = table.Column<bool>(type: "INTEGER", nullable: false),
                    Player1Id = table.Column<Guid>(type: "TEXT", nullable: true),
                    Player2Id = table.Column<Guid>(type: "TEXT", nullable: true),
                    Position = table.Column<int>(type: "INTEGER", nullable: false),
                    Round = table.Column<int>(type: "INTEGER", nullable: false),
                    TournamentId = table.Column<Guid>(type: "TEXT", nullable: false),
                    WinnerId = table.Column<Guid>(type: "TEXT", nullable: true)
                },
                constraints: table =>
                {
                    table.PrimaryKey("PK_KnockoutMatches", x => x.Id);
                });

            migrationBuilder.CreateIndex(
                name: "IX_Games_GroupRoundId",
                table: "Games",
                column: "GroupRoundId");

            migrationBuilder.CreateIndex(
                name: "IX_Games_KnockoutMatchId",
                table: "Games",
                column: "KnockoutMatchId");

            migrationBuilder.CreateIndex(
                name: "IX_GroupRounds_TournamentId_Round",
                table: "GroupRounds",
                columns: new[] { "TournamentId", "Round" });

            migrationBuilder.CreateIndex(
                name: "IX_KnockoutMatches_TournamentId_Round",
                table: "KnockoutMatches",
                columns: new[] { "TournamentId", "Round" });
        }
    }
}
