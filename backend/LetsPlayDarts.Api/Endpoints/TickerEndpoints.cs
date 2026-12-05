using LetsPlayDarts.Api.Realtime;
using LetsPlayDarts.Domain.Entities;
using LetsPlayDarts.Domain.Enums;
using LetsPlayDarts.Infrastructure;
using Microsoft.AspNetCore.SignalR;
using Microsoft.EntityFrameworkCore;

namespace LetsPlayDarts.Api.Endpoints;

/// <summary>
/// Paket 3: Laufzeile (P3-10/11), Durchsage (P3-12), Technik-Meldungen und
/// die Daten der Startseite (P3-02).
///
/// Rangfolge in der Laufzeile (P3-10): 1. Technik-Meldung, 2. Durchsage,
/// 3. Rekorde (kommen mit P2-22). Die Tablets holen den Stand über
/// <c>GET /ticker</c> und bekommen bei Änderungen ein „tickerUpdated“.
/// </summary>
public static class TickerEndpoints
{
    /// <summary>Ab so langer Trennung wird ein Tablet zur Technik-Meldung (P3-10).</summary>
    public static readonly TimeSpan TechnicalMessageAfter = TimeSpan.FromSeconds(30);

    public static void MapTickerEndpoints(this WebApplication app)
    {
        var events = app.MapGroup("/api/events/{eventId:guid}");

        // Anonym – die Tablets haben keine Anmeldung.
        events.MapGet("/ticker", async (Guid eventId, DartsDbContext db) =>
        {
            var ev = await db.Events.FindAsync(eventId);
            if (ev is null)
                return Results.NotFound();
            return Results.Ok(new TickerDto(ev.Name, ToAnnouncement(ev), await TechnicalMessagesAsync(db, eventId, DateTime.UtcNow)));
        });

        events.MapPut("/announcement", async (Guid eventId, StartAnnouncementRequest request, DartsDbContext db, IHubContext<GameHub> hub) =>
        {
            var ev = await db.Events.FindAsync(eventId);
            if (ev is null)
                return Results.NotFound();
            try
            {
                ev.StartAnnouncement(request.Text, request.Repeat, request.TargetAt?.ToUniversalTime(), DateTime.UtcNow);
            }
            catch (ArgumentException ex)
            {
                return Results.BadRequest(ex.Message);
            }
            await db.SaveChangesAsync();
            await NotifyAsync(hub, eventId);
            return Results.Ok(ToAnnouncement(ev));
        }).RequireAuthorization();

        events.MapDelete("/announcement", async (Guid eventId, DartsDbContext db, IHubContext<GameHub> hub) =>
        {
            var ev = await db.Events.FindAsync(eventId);
            if (ev is null)
                return Results.NotFound();
            ev.EndAnnouncement();
            await db.SaveChangesAsync();
            await NotifyAsync(hub, eventId);
            return Results.NoContent();
        }).RequireAuthorization();

        // Technik-Meldung quittieren: läuft dann nicht mehr auf den Tablets.
        events.MapPost("/technical-messages/{logId:guid}/acknowledge", async (Guid eventId, Guid logId, DartsDbContext db, IHubContext<GameHub> hub) =>
        {
            var entry = await db.DeviceConnectionLogs.FirstOrDefaultAsync(l => l.Id == logId && l.EventId == eventId);
            if (entry is null)
                return Results.NotFound();
            entry.Acknowledge(DateTime.UtcNow);
            await db.SaveChangesAsync();
            await NotifyAsync(hub, eventId);
            return Results.NoContent();
        }).RequireAuthorization();

        // P3-02: Kopfzeile und Meldungen der Startseite.
        events.MapGet("/dashboard", async (Guid eventId, DartsDbContext db) =>
        {
            var ev = await db.Events
                .Include(e => e.Players)
                .Include(e => e.Boards)
                .Include(e => e.Tournaments)
                .FirstOrDefaultAsync(e => e.Id == eventId);
            if (ev is null)
                return Results.NotFound();

            var tournamentIds = ev.Tournaments.Select(t => t.Id).ToList();
            var games = await db.Games
                .Where(g => tournamentIds.Contains(g.TournamentId))
                .Select(g => new { g.Status, g.StartedAt })
                .ToListAsync();

            return Results.Ok(new DashboardDto(
                ev.Players.Count,
                ev.Boards.Count,
                games.Count(g => g.Status == GameStatus.InProgress),
                games.Count(g => g.Status == GameStatus.Finished),
                games.Count == 0 ? null : UtcTime.Of(games.Min(g => g.StartedAt)),
                await TechnicalMessagesAsync(db, eventId, DateTime.UtcNow)));
        }).RequireAuthorization();
    }

    /// <summary>
    /// Offene Abbrüche von Tablets, die seit mindestens 30 s weg sind, noch
    /// an ihrem Board gekoppelt sind und nicht quittiert wurden.
    /// </summary>
    public static async Task<List<TechnicalMessageDto>> TechnicalMessagesAsync(DartsDbContext db, Guid eventId, DateTime now)
    {
        var limit = now - TechnicalMessageAfter;
        var open = await db.DeviceConnectionLogs
            .Where(l => l.EventId == eventId && l.Type == DeviceType.Tablet && l.ReconnectedAt == null && l.AcknowledgedAt == null && l.DisconnectedAt <= limit)
            .ToListAsync();
        if (open.Count == 0)
            return [];

        // Nur wenn das Tablet noch an diesem Board gekoppelt ist (sonst hat
        // längst ein Ersatz-Tablet übernommen, P1-33).
        var pairings = await db.Devices
            .Where(d => d.EventId == eventId && d.Type == DeviceType.Tablet)
            .Select(d => new { d.ClientDeviceId, d.BoardId })
            .ToListAsync();
        var boards = await db.Boards
            .Where(b => EF.Property<Guid>(b, "EventId") == eventId)
            .ToDictionaryAsync(b => b.Id, b => b.Number);

        return open
            .Where(l => pairings.Any(p => p.ClientDeviceId == l.ClientDeviceId && p.BoardId == l.BoardId))
            .Where(l => boards.ContainsKey(l.BoardId))
            .OrderBy(l => boards[l.BoardId])
            .Select(l => new TechnicalMessageDto(l.Id, boards[l.BoardId], $"Turnierleitung bitte zu Board {boards[l.BoardId]}", UtcTime.Of(l.DisconnectedAt)))
            .ToList();
    }

    public static Task NotifyAsync(IHubContext<GameHub> hub, Guid eventId) =>
        hub.Clients.Group(GameHub.EventGroupName(eventId)).SendAsync("tickerUpdated");

    private static AnnouncementDto? ToAnnouncement(Event ev) =>
        ev.AnnouncementId is { } id && ev.AnnouncementText is { } text
            ? new AnnouncementDto(id, text, ev.AnnouncementRepeat, UtcTime.Of(ev.AnnouncementTargetAt), UtcTime.Of(ev.AnnouncementStartedAt ?? DateTime.UtcNow))
            : null;
}

/// <param name="Repeat">Wie oft sie durchläuft; null = stehen lassen bis „Beenden“.</param>
/// <param name="TargetAt">Zielzeit für den Platzhalter {countdown} (z. B. „in 12 Minuten“).</param>
public record StartAnnouncementRequest(string Text, int? Repeat, DateTime? TargetAt);

public record AnnouncementDto(Guid Id, string Text, int? Repeat, DateTime? TargetAt, DateTime StartedAt);

public record TechnicalMessageDto(Guid Id, int BoardNumber, string Text, DateTime Since);

public record TickerDto(string EventName, AnnouncementDto? Announcement, List<TechnicalMessageDto> Technical);

public record DashboardDto(
    int Players,
    int Boards,
    int GamesRunning,
    int GamesFinished,
    DateTime? FirstGameStartedAt,
    List<TechnicalMessageDto> Technical);
