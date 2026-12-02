using LetsPlayDarts.Api.Realtime;
using LetsPlayDarts.Domain.Entities;
using LetsPlayDarts.Domain.Enums;
using LetsPlayDarts.Infrastructure;
using Microsoft.AspNetCore.SignalR;
using Microsoft.EntityFrameworkCore;

namespace LetsPlayDarts.Api.Endpoints;

/// <summary>
/// „Spiel beenden“ (P2-14) und automatisches Abschließen (E-06).
///
/// Ein Spiel ist nach dem letzten Wurf erst „fertig“ (Siegerehrung am
/// Tablet, noch korrigierbar). In die Rangliste kommt es erst, wenn es
/// abgeschlossen ist: am Tablet mit „Spiel beenden“, oder automatisch,
/// sobald am selben Board ein neues Spiel startet, spätestens nach
/// <see cref="AutoCloseAfter"/>. Automatisch abgeschlossene Spiele
/// erscheinen in der Turnierleitung als Hinweis „Board X: automatisch
/// beendet“, bis er quittiert wird.
/// </summary>
public static class GameClosing
{
    public static readonly TimeSpan AutoCloseAfter = TimeSpan.FromMinutes(5);

    public static void MapGameClosingEndpoints(this WebApplication app)
    {
        var notices = app.MapGroup("/api/events/{eventId:guid}/notices/auto-closed").RequireAuthorization();

        notices.MapGet("/", async (Guid eventId, DartsDbContext db) =>
        {
            var tournamentIds = await TournamentIdsOfEventAsync(db, eventId);
            var games = await db.Games
                .Where(g => tournamentIds.Contains(g.TournamentId) && g.AutoClosed && !g.AutoCloseNoticeAcknowledged)
                .ToListAsync();
            var boards = await db.Boards
                .Where(b => EF.Property<Guid>(b, "EventId") == eventId)
                .ToDictionaryAsync(b => b.Id, b => b.Number);

            return Results.Ok(games
                .OrderBy(g => g.ClosedAt)
                .Select(g => new AutoClosedNoticeDto(g.Id, g.BoardId, boards.GetValueOrDefault(g.BoardId), g.ClosedAt!.Value)));
        });

        notices.MapPost("/{gameId:guid}/ack", async (Guid eventId, Guid gameId, DartsDbContext db) =>
        {
            var game = await db.Games.FirstOrDefaultAsync(g => g.Id == gameId);
            if (game is null)
                return Results.NotFound();

            game.AcknowledgeAutoCloseNotice();
            await db.SaveChangesAsync();
            return Results.NoContent();
        });
    }

    /// <summary>
    /// Vor einem neuen Spiel am Board: ein dort noch nicht beendetes, aber
    /// fertig gespieltes Spiel automatisch abschließen (E-06) und die neuen
    /// Spieler für „Gleiche Spieler“ merken (P2-07). Speichert nicht selbst.
    /// </summary>
    internal static async Task<List<Game>> PrepareBoardForNewGameAsync(DartsDbContext db, Board board, IEnumerable<Guid> playerIds)
    {
        var open = await db.Games
            .Where(g => g.BoardId == board.Id && g.Status == GameStatus.Finished && g.ClosedAt == null)
            .ToListAsync();
        foreach (var game in open)
            game.Close(automatic: true);

        board.RememberPlayers(playerIds);
        return open;
    }

    /// <summary>Schließt alle Spiele ab, die seit mehr als <see cref="AutoCloseAfter"/> fertig sind (E-06).</summary>
    public static async Task<List<Game>> CloseStaleAsync(DartsDbContext db, DateTime nowUtc)
    {
        var limit = nowUtc - AutoCloseAfter;
        var stale = await db.Games
            .Where(g => g.Status == GameStatus.Finished && g.ClosedAt == null && g.FinishedAt != null && g.FinishedAt <= limit)
            .ToListAsync();
        foreach (var game in stale)
            game.Close(automatic: true);
        if (stale.Count > 0)
            await db.SaveChangesAsync();
        return stale;
    }

    /// <summary>Meldet abgeschlossene Spiele an Board-Monitore, Tablets, Leinwand und Turnierleitung.</summary>
    internal static async Task BroadcastAsync(IEnumerable<Game> games, DartsDbContext db, IHubContext<GameHub> hub)
    {
        foreach (var game in games)
        {
            var dto = await GameEndpoints.ToDtoAsync(game, db);
            await hub.Clients.Group(GameHub.GroupName(game.Id)).SendAsync("gameUpdated", dto);
            await hub.Clients.Group(GameHub.BoardGroupName(game.BoardId)).SendAsync("gameUpdated", dto);
        }
    }

    internal static async Task<List<Guid>> TournamentIdsOfEventAsync(DartsDbContext db, Guid eventId) =>
        await db.Tournaments.Where(t => EF.Property<Guid>(t, "EventId") == eventId).Select(t => t.Id).ToListAsync();
}

/// <summary>Prüft alle 20 Sekunden, ob fertige Spiele länger als 5 Minuten nicht beendet wurden (E-06).</summary>
public class AutoCloseService(IServiceScopeFactory scopes, ILogger<AutoCloseService> logger) : BackgroundService
{
    protected override async Task ExecuteAsync(CancellationToken stoppingToken)
    {
        using var timer = new PeriodicTimer(TimeSpan.FromSeconds(20));
        while (await timer.WaitForNextTickAsync(stoppingToken))
        {
            try
            {
                using var scope = scopes.CreateScope();
                var db = scope.ServiceProvider.GetRequiredService<DartsDbContext>();
                var hub = scope.ServiceProvider.GetRequiredService<IHubContext<GameHub>>();
                var closed = await GameClosing.CloseStaleAsync(db, DateTime.UtcNow);
                await GameClosing.BroadcastAsync(closed, db, hub);
            }
            catch (Exception ex) when (ex is not OperationCanceledException)
            {
                logger.LogWarning(ex, "Automatisches Beenden fehlgeschlagen, nächster Versuch in 20 s.");
            }
        }
    }
}

public record AutoClosedNoticeDto(Guid GameId, Guid BoardId, int BoardNumber, DateTime ClosedAt);
