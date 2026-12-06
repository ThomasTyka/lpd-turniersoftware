using LetsPlayDarts.Api.Realtime;
using LetsPlayDarts.Domain.Entities;
using LetsPlayDarts.Domain.Enums;
using LetsPlayDarts.Infrastructure;
using Microsoft.AspNetCore.SignalR;
using Microsoft.EntityFrameworkCore;

namespace LetsPlayDarts.Api.Endpoints;

/// <summary>
/// Rekorde (P2-22): neuer höchster Wurf (ab 90), neues höchstes Ergebnis
/// (erst nach Boardanzahl × 2 Spielen, nur Vorrunde) und jede 180. Nur echte
/// Rekorde (übertreffen, nicht einstellen); Korrekturen lösen keine aus.
/// Tablets (Laufzeile) und Leinwand (Titel) bekommen „recordSet“.
/// </summary>
public static class RecordEndpoints
{
    public const string RecordMessage = "recordSet";
    public const int MinRecordThrow = 90;

    public static void MapRecordEndpoints(this WebApplication app)
    {
        // Anonym: aktuelle Rekorde des Events (Startseite, Leinwand).
        app.MapGet("/api/events/{eventId:guid}/records", async (Guid eventId, DartsDbContext db) =>
        {
            var ev = await db.Events.Include(e => e.Players).FirstOrDefaultAsync(e => e.Id == eventId);
            if (ev is null) return Results.NotFound();
            var games = await GamesOfEventAsync(db, eventId);
            var names = ev.Players.ToDictionary(p => p.Id, p => p.DisplayName);
            var throws = games.SelectMany(g => g.Entries.SelectMany(e => e.RoundScores.Select(s => (e.PlayerId, Score: s)))).ToList();
            var bestThrow = throws.OrderByDescending(t => t.Score).FirstOrDefault();
            var finished = games.Where(g => g.KoGameId == null && g.Status == GameStatus.Finished).ToList();
            var bestGame = finished.SelectMany(g => g.Entries).OrderByDescending(e => e.Total).FirstOrDefault();
            return Results.Ok(new RecordsDto(
                throws.Count == 0 ? null : new RecordValueDto(names.GetValueOrDefault(bestThrow.PlayerId, "?"), bestThrow.Score),
                bestGame is null ? null : new RecordValueDto(names.GetValueOrDefault(bestGame.PlayerId, "?"), bestGame.Total),
                throws.Count(t => t.Score == 180)));
        });
    }

    private static async Task<List<Game>> GamesOfEventAsync(DartsDbContext db, Guid eventId)
    {
        var tournamentIds = await GameClosing.TournamentIdsOfEventAsync(db, eventId);
        return await db.Games.Where(g => tournamentIds.Contains(g.TournamentId)).ToListAsync();
    }

    /// <summary>
    /// Nach einem neu eingetragenen Wurf (nicht nach Korrekturen) prüfen, ob
    /// ein Rekord gefallen ist, und ihn melden. <paramref name="wasFinished"/>
    /// = Spielstatus vor dem Wurf (für „höchstes Ergebnis“ beim Spielende).
    /// </summary>
    public static async Task CheckAsync(DartsDbContext db, IHubContext<GameHub> hub, Game game, Guid playerId, int score, bool wasFinished, bool isShootout)
    {
        var (eventId, records) = await DetectAsync(db, game, playerId, score, wasFinished, isShootout);
        foreach (var record in records)
        {
            await hub.Clients.Group(GameHub.EventGroupName(eventId)).SendAsync(RecordMessage, record);
            await hub.Clients.Group(GameHub.LeinwandGroupName(eventId)).SendAsync(RecordMessage, record);
        }
    }

    /// <summary>Welche Rekorde ein neuer Wurf auslöst (ohne zu melden).</summary>
    public static async Task<(Guid EventId, List<RecordDto> Records)> DetectAsync(DartsDbContext db, Game game, Guid playerId, int score, bool wasFinished, bool isShootout)
    {
        var eventId = await db.Tournaments.Where(t => t.Id == game.TournamentId).Select(t => EF.Property<Guid>(t, "EventId")).FirstOrDefaultAsync();
        if (eventId == Guid.Empty) return (eventId, []);
        var games = await GamesOfEventAsync(db, eventId);
        var boards = await db.Boards.Where(b => EF.Property<Guid>(b, "EventId") == eventId).ToDictionaryAsync(b => b.Id, b => b.Number);
        var names = await db.Players.Where(p => EF.Property<Guid>(p, "EventId") == eventId).ToDictionaryAsync(p => p.Id, p => p.DisplayName);
        var boardNumber = boards.GetValueOrDefault(game.BoardId);
        var records = new List<RecordDto>();

        // Wurf: jede 180; sonst neuer höchster Wurf ab 90 (Shootout-Aufnahmen zählen nicht).
        if (!isShootout)
        {
            if (score == 180)
            {
                records.Add(new RecordDto(RecordKinds.OneEighty, names.GetValueOrDefault(playerId, "?"), score, boardNumber, game.Id));
            }
            else if (score >= MinRecordThrow)
            {
                var entry = game.Entries.First(e => e.PlayerId == playerId);
                var thisIndex = entry.RoundScores.Count - 1;
                var others = games.SelectMany(g => g.Entries.SelectMany(e => e.RoundScores.Select((s, i) => (g.Id, e.PlayerId, i, s))))
                    .Where(t => !(t.Id == game.Id && t.PlayerId == playerId && t.i == thisIndex))
                    .Select(t => t.s)
                    .DefaultIfEmpty(0)
                    .Max();
                if (score > others)
                    records.Add(new RecordDto(RecordKinds.HighestThrow, names.GetValueOrDefault(playerId, "?"), score, boardNumber, game.Id));
            }
        }

        // Ergebnis: Spiel der Vorrunde gerade fertig geworden, genug Spiele gespielt, übertrifft alle anderen.
        if (!wasFinished && game.Status == GameStatus.Finished && game.KoGameId is null)
        {
            var otherFinished = games.Where(g => g.Id != game.Id && g.KoGameId == null && g.Status == GameStatus.Finished).ToList();
            if (otherFinished.Count >= boards.Count * 2)
            {
                var best = game.Entries.OrderByDescending(e => e.Total).First();
                var previous = otherFinished.SelectMany(g => g.Entries).Select(e => e.Total).DefaultIfEmpty(0).Max();
                if (best.Total > previous)
                    records.Add(new RecordDto(RecordKinds.HighestGame, names.GetValueOrDefault(best.PlayerId, "?"), best.Total, boardNumber, game.Id));
            }
        }

        return (eventId, records);
    }
}

public static class RecordKinds
{
    public const string HighestThrow = "throw";
    public const string HighestGame = "game";
    public const string OneEighty = "180";
}

/// <param name="Kind">„throw“ (neuer höchster Wurf), „game“ (neues höchstes Ergebnis) oder „180“.</param>
public record RecordDto(string Kind, string PlayerName, int Score, int BoardNumber, Guid GameId);

public record RecordValueDto(string PlayerName, int Score);

public record RecordsDto(RecordValueDto? HighestThrow, RecordValueDto? HighestGame, int OneEighties);
