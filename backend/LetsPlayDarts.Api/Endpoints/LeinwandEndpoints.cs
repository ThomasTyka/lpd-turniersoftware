using LetsPlayDarts.Api.Realtime;
using LetsPlayDarts.Domain.Entities;
using LetsPlayDarts.Domain.Enums;
using LetsPlayDarts.Infrastructure;
using Microsoft.AspNetCore.SignalR;
using Microsoft.EntityFrameworkCore;

namespace LetsPlayDarts.Api.Endpoints;

/// <summary>
/// Leinwand scene-rotation configuration ("Szenen-System [...] Steuerung
/// vom Notebook", project plan 3.3).
/// </summary>
public static class LeinwandEndpoints
{
    public static void MapLeinwandEndpoints(this WebApplication app)
    {
        var events = app.MapGroup("/api/events/{eventId:guid}");

        // Anonymous - the Leinwand itself has no login, same as the other
        // public displays.
        events.MapGet("/leinwand-settings", async (Guid eventId, DartsDbContext db) =>
        {
            var settings = await db.LeinwandSettings.FirstOrDefaultAsync(s => s.EventId == eventId)
                ?? new LeinwandSettings(eventId);
            return Results.Ok(ToDto(settings));
        });

        events.MapPut("/leinwand-settings", async (Guid eventId, LeinwandSettingsRequest request, DartsDbContext db, IHubContext<GameHub> hub) =>
        {
            var settings = await db.LeinwandSettings.FirstOrDefaultAsync(s => s.EventId == eventId);
            if (settings is null)
            {
                settings = new LeinwandSettings(eventId);
                db.LeinwandSettings.Add(settings);
            }

            try
            {
                settings.Update(request.ActiveScenes, request.IntervalSeconds, request.PinnedScene);
            }
            catch (ArgumentException ex)
            {
                return Results.BadRequest(ex.Message);
            }

            await db.SaveChangesAsync();
            var dto = ToDto(settings);
            await hub.Clients.Group(GameHub.LeinwandGroupName(eventId)).SendAsync("leinwandSettingsUpdated", dto);
            return Results.Ok(dto);
        }).RequireAuthorization();

        // P1-21: Leinwand-Startwerte (Ausgabe TV/Beamer, Tempo, Schrittweite).
        // Gespeichert ab Paket 1b, angewendet von der Leinwand in Paket 4.
        events.MapPut("/leinwand-startwerte", async (Guid eventId, LeinwandStartValuesRequest request, DartsDbContext db, IHubContext<GameHub> hub) =>
        {
            var settings = await db.LeinwandSettings.FirstOrDefaultAsync(s => s.EventId == eventId);
            if (settings is null)
            {
                settings = new LeinwandSettings(eventId);
                db.LeinwandSettings.Add(settings);
            }

            try
            {
                settings.SetStartValues(request.Output, request.ScrollSeconds, request.ScrollStepRows);
                if (request.Paused is { } paused)
                    settings.SetPaused(paused);
            }
            catch (ArgumentException ex)
            {
                return Results.BadRequest(ex.Message);
            }

            await db.SaveChangesAsync();
            var dto = ToDto(settings);
            await hub.Clients.Group(GameHub.LeinwandGroupName(eventId)).SendAsync("leinwandSettingsUpdated", dto);
            return Results.Ok(dto);
        }).RequireAuthorization();

        // P4-31/P5-11: „Leinwand zeigt“ – genau eine Ansicht, kein automatischer Wechsel.
        events.MapPut("/leinwand-view", async (Guid eventId, LeinwandViewRequest request, DartsDbContext db, IHubContext<GameHub> hub) =>
        {
            var settings = await db.LeinwandSettings.FirstOrDefaultAsync(s => s.EventId == eventId);
            if (settings is null)
            {
                if (await db.Events.FindAsync(eventId) is null)
                    return Results.NotFound();
                settings = new LeinwandSettings(eventId);
                db.LeinwandSettings.Add(settings);
            }

            try
            {
                settings.SetView(request.View);
            }
            catch (ArgumentException ex)
            {
                return Results.BadRequest(ex.Message);
            }

            await db.SaveChangesAsync();
            var dto = ToDto(settings);
            await hub.Clients.Group(GameHub.LeinwandGroupName(eventId)).SendAsync("leinwandSettingsUpdated", dto);
            return Results.Ok(dto);
        }).RequireAuthorization();

        // Anonym – Daten für Welcome (P4-31) und Rangliste (Finallinie):
        // Eventname, Datum, Ort, Logo und die Regeln des Turniers.
        events.MapGet("/leinwand-info", async (Guid eventId, DartsDbContext db) =>
        {
            var ev = await db.Events.FindAsync(eventId);
            if (ev is null)
                return Results.NotFound();
            var tournament = await CurrentTournamentAsync(db, eventId);
            return Results.Ok(new LeinwandInfoDto(
                ev.Name,
                UtcTime.Of(ev.EventDate),
                ev.Location,
                ev.LogoPath is not null,
                EventEndpoints.LogoVersion(ev),
                ev.LogoStyle,
                ev.WelcomeVideoPath is null ? null : Path.GetFileName(ev.WelcomeVideoPath),
                tournament?.QualificationSettings.Mode.ToString(),
                tournament?.QualificationSettings.Rounds,
                tournament?.QualificationBestOf,
                tournament?.FinalPlaces ?? Tournament.DefaultFinalPlaces,
                tournament?.FinalHasStarted ?? false));
        });

        // Anonymous - qualification leaderboard for the Leinwand's
        // „Rangliste Vorrunde“. Bleibt auch nach „Vorrunde beenden“ sichtbar
        // (Turnier dann FinalStarted/Finished).
        events.MapGet("/leinwand-leaderboard", async (Guid eventId, DartsDbContext db) =>
        {
            var tournament = await CurrentTournamentAsync(db, eventId);
            if (tournament is null)
                return Results.NotFound();

            // Uses the tournament's own persistent QualificationBestOf
            // setting (mirrors the old system's event.bestOfX) rather than a
            // hardcoded number - set once in the Regie, applies everywhere
            // including here.
            return Results.Ok(await TournamentEndpoints.GetLeaderboardEntriesAsync(tournament.Id, tournament.QualificationBestOf, db));
        });
    }

    /// <summary>
    /// Das Turnier, das die Leinwand zeigt: das laufende, sonst das zuletzt
    /// ins Finale gegangene bzw. beendete, sonst das noch nicht gestartete
    /// (für die Regeln im Welcome). Pro Event gibt es in v2 nur eins.
    /// </summary>
    private static async Task<Tournament?> CurrentTournamentAsync(DartsDbContext db, Guid eventId)
    {
        var tournaments = await db.Tournaments
            .Where(t => EF.Property<Guid>(t, "EventId") == eventId && t.Status != TournamentStatus.Cancelled)
            .ToListAsync();
        return tournaments
            .OrderBy(t => t.Status switch
            {
                TournamentStatus.Running => 0,
                TournamentStatus.FinalStarted => 1,
                TournamentStatus.Finished => 2,
                _ => 3,
            })
            .FirstOrDefault();
    }

    private static LeinwandSettingsDto ToDto(LeinwandSettings settings) =>
        new(settings.ActiveScenes, settings.IntervalSeconds, settings.PinnedScene, settings.Output, settings.ScrollSeconds, settings.ScrollStepRows, settings.Paused, settings.View);
}

public record LeinwandViewRequest(string View);

/// <param name="Mode">Spielart der Vorrunde (Highscore/X01), null ohne Turnier.</param>
/// <param name="BestOf">„Beste X zählen“, null = alle Spiele zählen.</param>
public record LeinwandInfoDto(
    string EventName,
    DateTime EventDate,
    string Location,
    bool HasLogo,
    string? LogoVersion,
    string? LogoStyle,
    string? WelcomeVideoVersion,
    string? Mode,
    int? Rounds,
    int? BestOf,
    int FinalPlaces,
    bool FinalHasStarted);

public record LeinwandSettingsDto(
    IReadOnlyList<string> ActiveScenes,
    int IntervalSeconds,
    string? PinnedScene,
    string Output,
    int ScrollSeconds,
    int ScrollStepRows,
    bool Paused,
    string View);

/// <param name="Paused">Leinwand-Steuerung „Pause“ (P3-02); weglassen = unverändert.</param>
public record LeinwandStartValuesRequest(string Output, int ScrollSeconds, int ScrollStepRows, bool? Paused = null);

public record LeinwandSettingsRequest(IReadOnlyList<string> ActiveScenes, int IntervalSeconds, string? PinnedScene);
