using LetsPlayDarts.Api.Knockout;
using LetsPlayDarts.Domain.Entities;
using LetsPlayDarts.Domain.Enums;
using LetsPlayDarts.Infrastructure;
using Microsoft.EntityFrameworkCore;

namespace LetsPlayDarts.Api.Endpoints;

/// <summary>
/// Paket 6: alle Zahlen für das Kunden-PDF „Ihr Abend“ (P6-10 bis P6-14).
/// Das PDF selbst baut die Berichtsseite im Browser (Druckdialog).
/// </summary>
public static class ReportEndpoints
{
    public static void MapReportEndpoints(this WebApplication app)
    {
        app.MapGet("/api/events/{eventId:guid}/report", async (Guid eventId, DartsDbContext db) =>
        {
            var ev = await db.Events.Include(e => e.Players).Include(e => e.Boards).FirstOrDefaultAsync(e => e.Id == eventId);
            if (ev is null)
                return Results.NotFound();
            var tournament = await KoEndpoints.TournamentOfAsync(db, eventId);
            if (tournament is null)
                return Results.NotFound("Für dieses Event gibt es kein Turnier.");
            return Results.Ok(await BuildAsync(db, ev, tournament));
        }).RequireAuthorization();
    }

    public static async Task<ReportDto> BuildAsync(DartsDbContext db, Event ev, Tournament tournament)
    {
        var games = await db.Games
            .Where(g => g.TournamentId == tournament.Id && g.Status == GameStatus.Finished)
            .OrderBy(g => g.StartedAt)
            .ToListAsync();
        // Vorrunde zählt erst nach „Spiel beenden“ (P2-14), K.O.-Sätze sobald fertig gespielt.
        games = games.Where(g => g.KoGameId is not null || g.ClosedAt is not null).ToList();
        var qualification = games.Where(g => g.KoGameId is null).ToList();

        var gameIds = games.Select(g => g.Id).ToList();
        var submissions = await db.TurnSubmissions.Where(t => gameIds.Contains(t.GameId)).ToListAsync();
        var boardNumbers = ev.Boards.ToDictionary(b => b.Id, b => b.Number);
        var players = ev.Players.ToDictionary(p => p.Id);
        string Name(Guid id) => players.TryGetValue(id, out var p) ? p.DisplayName : "?";

        // P6-14: Uhrzeit und Board jeder Aufnahme – aus den empfangenen Würfen, sonst Spielbeginn.
        DateTime TimeOf(Game g, Guid playerId, int round) =>
            UtcTime.Of(submissions
                .Where(s => s.GameId == g.Id && s.PlayerId == playerId && s.RoundIndex == round)
                .OrderByDescending(s => s.ReceivedAt)
                .Select(s => (DateTime?)s.ReceivedAt)
                .FirstOrDefault() ?? g.StartedAt);

        var throws = games
            .SelectMany(g => g.Entries.SelectMany(e => e.RoundScores.Select((score, i) => (Game: g, e.PlayerId, Round: i, Score: score))))
            .ToList();
        var oneEighties = throws
            .Where(t => t.Score == 180)
            .Select(t => new ReportThrowDto(Name(t.PlayerId), boardNumbers.GetValueOrDefault(t.Game.BoardId), TimeOf(t.Game, t.PlayerId, t.Round)))
            .OrderBy(t => t.At)
            .ToList();

        ReportHighlightDto? highestGame = null;
        var bestGame = qualification.SelectMany(g => g.Entries.Select(e => (Game: g, Entry: e))).OrderByDescending(x => x.Entry.Total).FirstOrDefault();
        if (bestGame.Entry is not null)
            highestGame = new ReportHighlightDto(Name(bestGame.Entry.PlayerId), bestGame.Entry.Total, 1, UtcTime.Of(bestGame.Game.StartedAt));

        ReportHighlightDto? highestThrow = null;
        if (throws.Count > 0)
        {
            var max = throws.Max(t => t.Score);
            var first = throws.Where(t => t.Score == max).OrderBy(t => TimeOf(t.Game, t.PlayerId, t.Round)).First();
            highestThrow = new ReportHighlightDto(Name(first.PlayerId), max, throws.Count(t => t.Score == max), TimeOf(first.Game, first.PlayerId, first.Round));
        }

        // Rangliste Vorrunde (Summe der besten X, P4-02) und alle Spiele je Spieler in Spielreihenfolge.
        var bestOf = tournament.QualificationBestOf;
        var ranking = await TournamentEndpoints.GetLeaderboardEntriesAsync(tournament.Id, bestOf, db);
        var rankOf = ranking.Select((r, i) => (r.PlayerId, Rank: i + 1)).ToDictionary(x => x.PlayerId, x => x.Rank);
        var allGames = qualification
            .SelectMany(g => g.Entries.Select(e => (e.PlayerId, e.Total, g.StartedAt)))
            .GroupBy(x => x.PlayerId)
            .Select(grp =>
            {
                var ordered = grp.OrderBy(x => x.StartedAt).Select(x => x.Total).ToList();
                var counted = new List<int>(ordered.OrderByDescending(x => x).Take(bestOf ?? ordered.Count));
                var chips = ordered.Select(score =>
                {
                    var isCounted = counted.Remove(score);
                    return new ReportGameChipDto(score, isCounted);
                }).ToList();
                var p = players.GetValueOrDefault(grp.Key);
                return new ReportPlayerGamesDto(grp.Key, Name(grp.Key), p?.LastName ?? "", p?.FirstName ?? "", rankOf.GetValueOrDefault(grp.Key), chips);
            })
            .OrderBy(x => x.LastName, StringComparer.Create(new System.Globalization.CultureInfo("de-DE"), true))
            .ThenBy(x => x.FirstName, StringComparer.Create(new System.Globalization.CultureInfo("de-DE"), true))
            .ToList();

        // K.O.: Baum samt Sätzen (Einzelsätze im „Weg zum Pokal“).
        var ko = await KoService.StateAsync(db, tournament, false);
        var koLegs = games
            .Where(g => g.KoGameId is not null)
            .OrderBy(g => g.LegNumber)
            .Select(g => new ReportLegDto(g.KoGameId!.Value, g.LegNumber, g.Entries.Select(e => new ReportLegScoreDto(e.PlayerId, e.Total, e.ShootoutScores.ToList())).ToList()))
            .ToList();

        var qualificationThrows = qualification.Sum(g => g.Entries.Sum(e => e.RoundScores.Count));
        return new ReportDto(
            ev.Name,
            ev.CustomerName,
            UtcTime.Of(ev.EventDate),
            ev.Location,
            ev.LogoPath is not null,
            EventEndpoints.LogoVersion(ev),
            ev.LogoStyle,
            tournament.QualificationSettings.Mode.ToString(),
            tournament.QualificationSettings.Rounds,
            bestOf,
            tournament.FinalPlaces,
            games.Select(g => g.Entries.Select(e => e.PlayerId)).SelectMany(x => x).Distinct().Count(),
            games.Count,
            throws.Count,
            oneEighties.Count,
            qualification.Count == 0 ? 0 : (int)Math.Round(qualification.SelectMany(g => g.Entries).Average(e => e.Total)),
            ev.Boards.Count,
            games.Count == 0 ? null : UtcTime.Of(games.Min(g => g.StartedAt)),
            games.Count == 0 ? null : UtcTime.Of(games.Max(g => g.FinishedAt ?? g.StartedAt)),
            highestGame,
            highestThrow,
            oneEighties,
            ranking.Select((r, i) => new ReportRankDto(i + 1, r.PlayerName, r.Score, r.GameScores.Take(bestOf ?? r.GameScores.Count).ToList(), r.GamesPlayed)).ToList(),
            allGames,
            ko,
            koLegs,
            qualificationThrows);
    }
}

public record ReportDto(
    string EventName,
    string CustomerName,
    DateTime EventDate,
    string Location,
    bool HasLogo,
    string? LogoVersion,
    string? LogoStyle,
    string Mode,
    int? Rounds,
    int? BestOf,
    int FinalPlaces,
    int Participants,
    int Games,
    int Throws,
    int OneEighties,
    int AverageGame,
    int Boards,
    DateTime? FirstGameAt,
    DateTime? LastGameAt,
    ReportHighlightDto? HighestGame,
    ReportHighlightDto? HighestThrow,
    List<ReportThrowDto> OneEightyList,
    List<ReportRankDto> Ranking,
    List<ReportPlayerGamesDto> AllGames,
    KoStateDto Ko,
    List<ReportLegDto> KoLegs,
    int QualificationThrows);

public record ReportHighlightDto(string PlayerName, int Score, int Count, DateTime At);

public record ReportThrowDto(string PlayerName, int BoardNumber, DateTime At);

public record ReportRankDto(int Rank, string Name, int Total, List<int> Best, int Games);

public record ReportGameChipDto(int Score, bool Counted);

public record ReportPlayerGamesDto(Guid PlayerId, string Name, string LastName, string FirstName, int Rank, List<ReportGameChipDto> Games);

public record ReportLegDto(Guid KoGameId, int LegNumber, List<ReportLegScoreDto> Scores);

public record ReportLegScoreDto(Guid PlayerId, int Total, List<int> Shootout);
