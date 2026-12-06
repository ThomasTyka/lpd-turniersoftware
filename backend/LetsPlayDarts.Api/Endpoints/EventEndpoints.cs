using System.Diagnostics;
using LetsPlayDarts.Api.Realtime;
using LetsPlayDarts.Domain;
using LetsPlayDarts.Domain.Entities;
using LetsPlayDarts.Domain.Enums;
using LetsPlayDarts.Domain.ValueObjects;
using LetsPlayDarts.Infrastructure;
using Microsoft.AspNetCore.SignalR;
using Microsoft.EntityFrameworkCore;

namespace LetsPlayDarts.Api.Endpoints;

public static class EventEndpoints
{
    private static readonly string[] AllowedLogoContentTypes = ["image/png", "image/jpeg", "image/svg+xml"];

    /// <summary>Welcome-Video höchstens 500 MB (E-46).</summary>
    public const long MaxWelcomeVideoBytes = 500L * 1024 * 1024;

    /// <summary>Startwerte (Thomas 05.12.2026): Highscore, 5 Runden, beste 3; Finale Highscore 5 Runden.</summary>
    public const int DefaultRounds = 5;
    public const int DefaultBestOf = 3;

    public static Tournament CreateDefaultTournament() => new(
        new GameSettings(GameMode.Highscore, rounds: DefaultRounds),
        new GameSettings(GameMode.Highscore, rounds: DefaultRounds),
        DefaultBestOf);

    public static void MapEventEndpoints(this WebApplication app)
    {
        var events = app.MapGroup("/api/events").RequireAuthorization();

        events.MapPost("/", async (CreateEventRequest request, DartsDbContext db) =>
        {
            try
            {
                var newEvent = new Event(request.Name, request.CustomerName, request.EventDate, request.Location, request.PlannedBoardCount);
                newEvent.SetNote(request.Note);
                for (var number = 1; number <= (request.PlannedBoardCount ?? 0); number++)
                    newEvent.AddBoard(new Board(number));
                // E-03: genau ein Turnier pro Event – entsteht gleich mit,
                // mit den Startwerten aus P1-21 (alles danach änderbar).
                newEvent.AddTournament(CreateDefaultTournament());
                db.Events.Add(newEvent);
                await db.SaveChangesAsync();
                return Results.Created($"/api/events/{newEvent.Id}", newEvent);
            }
            catch (ArgumentException ex)
            {
                return Results.BadRequest(ex.Message);
            }
        });

        // Newest/soonest event first by default - no explicit order previously
        // meant whatever order SQLite happened to return (roughly insertion
        // order, but not a guaranteed contract).
        events.MapGet("/", async (DartsDbContext db) =>
            await db.Events.OrderByDescending(e => e.EventDate).ToListAsync());

        events.MapDelete("/{id:guid}", async (Guid id, DartsDbContext db) =>
        {
            var eventEntity = await db.Events.Include(e => e.Tournaments).FirstOrDefaultAsync(e => e.Id == id);
            if (eventEntity is null)
                return Results.NotFound();

            // Players/Tournaments/Boards/Teams cascade automatically (see
            // DartsDbContext), but Game/KoGame/KoRound only carry
            // a plain TournamentId - no FK relationship is configured for
            // them, so they'd otherwise be left behind as orphaned rows.
            var tournamentIds = eventEntity.Tournaments.Select(t => t.Id).ToList();
            var gameIds = db.Games.Where(g => tournamentIds.Contains(g.TournamentId)).Select(g => g.Id);
            db.TurnSubmissions.RemoveRange(db.TurnSubmissions.Where(t => gameIds.Contains(t.GameId)));
            db.Games.RemoveRange(db.Games.Where(g => tournamentIds.Contains(g.TournamentId)));
            db.KoGames.RemoveRange(db.KoGames.Where(g => tournamentIds.Contains(g.TournamentId)));
            db.KoRounds.RemoveRange(db.KoRounds.Where(r => tournamentIds.Contains(r.TournamentId)));
            db.Devices.RemoveRange(db.Devices.Where(d => d.EventId == id));
            db.DeviceConnectionLogs.RemoveRange(db.DeviceConnectionLogs.Where(l => l.EventId == id));
            db.LeinwandSettings.RemoveRange(db.LeinwandSettings.Where(s => s.EventId == id));

            db.Events.Remove(eventEntity);
            await db.SaveChangesAsync();
            return Results.NoContent();
        });

        events.MapPut("/{id:guid}", async (Guid id, EditEventRequest request, DartsDbContext db) =>
        {
            var eventEntity = await db.Events.FindAsync(id);
            if (eventEntity is null)
                return Results.NotFound();

            try
            {
                eventEntity.Edit(request.Name, request.CustomerName, request.EventDate, request.Location);
                eventEntity.SetNote(request.Note);
                await db.SaveChangesAsync();
                return Results.Ok(eventEntity);
            }
            catch (ArgumentException ex)
            {
                return Results.BadRequest(ex.Message);
            }
        });

        events.MapGet("/{id:guid}", async (Guid id, DartsDbContext db) =>
            await db.Events
                .Include(e => e.Players)
                .Include(e => e.Boards.OrderBy(b => b.Number))
                .Include(e => e.Tournaments)
                .Include(e => e.Teams)
                .FirstOrDefaultAsync(e => e.Id == id)
                is { } foundEvent
                ? Results.Ok(foundEvent)
                : Results.NotFound());

        // Regie-only (was briefly opened up to unauthenticated Tablets for
        // walk-up registration; reverted - adding/correcting a player is
        // Regie territory only, same as everything else in this group).
        events.MapPost("/{id:guid}/players", async (Guid id, CreatePlayerRequest request, DartsDbContext db) =>
        {
            // Include(Players) - AddPlayer's duplicate-display-name check
            // (EnsureUniqueDisplayName) needs the existing roster loaded to
            // compare against; FindAsync alone leaves it empty.
            var eventEntity = await db.Events.Include(e => e.Players).FirstOrDefaultAsync(e => e.Id == id);
            if (eventEntity is null)
                return Results.NotFound();

            try
            {
                var player = new Player(request.FirstName, request.LastName, request.Nickname);
                eventEntity.AddPlayer(player);
                await db.SaveChangesAsync();
                return Results.Created($"/api/events/{id}/players/{player.Id}", player);
            }
            catch (ArgumentException ex)
            {
                return Results.BadRequest(ex.Message);
            }
        });

        events.MapPut("/{id:guid}/players/{playerId:guid}", async (Guid id, Guid playerId, CreatePlayerRequest request, DartsDbContext db) =>
        {
            var eventEntity = await db.Events.Include(e => e.Players).FirstOrDefaultAsync(e => e.Id == id);
            if (eventEntity is null)
                return Results.NotFound();

            var player = eventEntity.Players.FirstOrDefault(p => p.Id == playerId);
            if (player is null)
                return Results.NotFound();

            try
            {
                eventEntity.RenamePlayer(playerId, request.FirstName, request.LastName, request.Nickname);
                await db.SaveChangesAsync();
                return Results.Ok(player);
            }
            catch (ArgumentException ex)
            {
                return Results.BadRequest(ex.Message);
            }
        });

        events.MapDelete("/{id:guid}/players/{playerId:guid}", async (Guid id, Guid playerId, DartsDbContext db) =>
        {
            var eventEntity = await db.Events.Include(e => e.Players).FirstOrDefaultAsync(e => e.Id == id);
            if (eventEntity is null)
                return Results.NotFound();

            var player = eventEntity.Players.FirstOrDefault(p => p.Id == playerId);
            if (player is null)
                return Results.NotFound();

            eventEntity.RemovePlayer(player);
            await db.SaveChangesAsync();
            return Results.NoContent();
        });

        // P1-22: Spieler-Import. Die Datei (CSV mit Komma/Semikolon oder Excel)
        // liest die Turnierleitung im Browser und ordnet die Spalten zu; hier
        // kommen nur noch die Zeilen an. Doppelte Namen: der erste zählt, weitere
        // werden mit Grund übersprungen (E-26). Die Team-Spalte wird über das
        // vorhandene Team-Modell gespeichert (Teams in v2 ausgeblendet, E-01).
        // Ersetzt den früheren CSV-Import mit festen Spalten (E-34).
        events.MapPost("/{id:guid}/players/import-rows", async (Guid id, ImportPlayerRowsRequest request, DartsDbContext db) =>
        {
            var eventEntity = await db.Events
                .Include(e => e.Players)
                .Include(e => e.Teams)
                .FirstOrDefaultAsync(e => e.Id == id);
            if (eventEntity is null)
                return Results.NotFound();

            return Results.Ok(await PlayerImport.ImportAsync(eventEntity, request, db));
        });

        // CSV-Export der Spielerliste - Gegenstück zum Import, gleiches
        // Spaltenformat, damit eine exportierte Datei direkt wieder
        // importierbar ist (z.B. zum Anpassen in Excel und Re-Import).
        events.MapGet("/{id:guid}/players/export", async (Guid id, DartsDbContext db) =>
        {
            var eventEntity = await db.Events.Include(e => e.Players).FirstOrDefaultAsync(e => e.Id == id);
            if (eventEntity is null)
                return Results.NotFound();

            var csv = new System.Text.StringBuilder("Vorname,Nachname,Spitzname\n");
            foreach (var player in eventEntity.Players)
                csv.Append($"{EscapeCsv(player.FirstName)},{EscapeCsv(player.LastName)},{EscapeCsv(player.Nickname ?? "")}\n");

            var bytes = System.Text.Encoding.UTF8.GetBytes(csv.ToString());
            return Results.File(bytes, "text/csv", $"spieler-{eventEntity.Name}.csv");
        });

        // Lets the "Neues Spiel"/player-picker UI grey out players who
        // can't actually be picked, instead of letting them be selected
        // and only finding out on submit (see FindPlayerAlreadyInProgressAsync -
        // same "a real person can't stand at two boards at once" rule,
        // just proactively reported for the whole event's roster at once).
        // Anonymous - the Tablet's own player picker needs this too (see
        // TabletScoreEntry.tsx's NewGameOnBoard), and it's an unauthenticated
        // device like the rest of its endpoints.
        events.MapGet("/{id:guid}/players/busy", async (Guid id, DartsDbContext db) =>
        {
            var eventEntity = await db.Events.Include(e => e.Players).FirstOrDefaultAsync(e => e.Id == id);
            if (eventEntity is null)
                return Results.NotFound();

            var playerIds = eventEntity.Players.Select(p => p.Id).ToHashSet();
            var inProgressGames = await db.Games.Where(g => g.Status == GameStatus.InProgress).ToListAsync();
            var busyIds = inProgressGames
                .SelectMany(g => g.Entries)
                .Select(e => e.PlayerId)
                .Where(playerIds.Contains)
                .Distinct()
                .ToList();
            return Results.Ok(busyIds);
        }).AllowAnonymous();

        events.MapPost("/{id:guid}/boards", async (Guid id, CreateBoardRequest request, DartsDbContext db) =>
        {
            var eventEntity = await db.Events.FindAsync(id);
            if (eventEntity is null)
                return Results.NotFound();

            try
            {
                var board = new Board(request.Number, request.LocationDescription, request.Name);
                eventEntity.AddBoard(board);
                await db.SaveChangesAsync();
                return Results.Created($"/api/events/{id}/boards/{board.Id}", board);
            }
            catch (ArgumentException ex)
            {
                return Results.BadRequest(ex.Message);
            }
        });

        events.MapPut("/{id:guid}/boards/{boardId:guid}", async (Guid id, Guid boardId, RenameBoardRequest request, DartsDbContext db) =>
        {
            var eventEntity = await db.Events.Include(e => e.Boards).FirstOrDefaultAsync(e => e.Id == id);
            if (eventEntity is null)
                return Results.NotFound();

            var board = eventEntity.Boards.FirstOrDefault(b => b.Id == boardId);
            if (board is null)
                return Results.NotFound();

            board.Rename(request.Name);
            await db.SaveChangesAsync();
            return Results.Ok(board);
        });

        events.MapPost("/{id:guid}/boards/shuffle-names", async (Guid id, DartsDbContext db) =>
        {
            var eventEntity = await db.Events.Include(e => e.Boards).FirstOrDefaultAsync(e => e.Id == id);
            if (eventEntity is null)
                return Results.NotFound();

            var shuffled = BoardNamePool.Names.OrderBy(_ => Random.Shared.Next()).ToArray();
            var boards = eventEntity.Boards.OrderBy(b => b.Number).ToList();
            for (var i = 0; i < boards.Count; i++)
            {
                // More boards than pool entries: later boards keep whatever
                // name they already had rather than going nameless.
                if (i < shuffled.Length)
                    boards[i].Rename(shuffled[i]);
            }

            await db.SaveChangesAsync();
            return Results.Ok(boards);
        });

        events.MapDelete("/{id:guid}/boards/{boardId:guid}", async (Guid id, Guid boardId, DartsDbContext db) =>
        {
            var eventEntity = await db.Events.Include(e => e.Boards).FirstOrDefaultAsync(e => e.Id == id);
            if (eventEntity is null)
                return Results.NotFound();

            var board = eventEntity.Boards.FirstOrDefault(b => b.Id == boardId);
            if (board is null)
                return Results.NotFound();

            // Devices only carry a plain BoardId (no FK relationship), so
            // paired devices are cleaned up explicitly rather than left
            // dangling on a board that no longer exists.
            db.Devices.RemoveRange(db.Devices.Where(d => d.BoardId == boardId));
            eventEntity.RemoveBoard(board);
            await db.SaveChangesAsync();
            return Results.NoContent();
        });

        events.MapPut("/{id:guid}/planned-board-count", async (Guid id, SetPlannedBoardCountRequest request, DartsDbContext db) =>
        {
            var eventEntity = await db.Events.FindAsync(id);
            if (eventEntity is null)
                return Results.NotFound();

            try
            {
                eventEntity.SetPlannedBoardCount(request.PlannedBoardCount);
                await db.SaveChangesAsync();
                return Results.Ok(eventEntity);
            }
            catch (ArgumentException ex)
            {
                return Results.BadRequest(ex.Message);
            }
        });

        events.MapPut("/{id:guid}/branding", async (Guid id, SetBrandingRequest request, DartsDbContext db, IHubContext<GameHub> hub) =>
        {
            var eventEntity = await db.Events.FindAsync(id);
            if (eventEntity is null)
                return Results.NotFound();

            try
            {
                eventEntity.SetBranding(request.PrimaryColor, request.SecondaryColor);
                await db.SaveChangesAsync();
                await hub.Clients.Group(GameHub.LeinwandGroupName(id)).SendAsync("brandingUpdated");
                return Results.Ok(eventEntity);
            }
            catch (ArgumentException ex)
            {
                return Results.BadRequest(ex.Message);
            }
        });

        events.MapPost("/{id:guid}/logo", async (Guid id, IFormFile file, DartsDbContext db, IConfiguration config, IHubContext<GameHub> hub) =>
        {
            var eventEntity = await db.Events.FindAsync(id);
            if (eventEntity is null)
                return Results.NotFound();

            if (file.Length == 0)
                return Results.BadRequest("Logo file is empty.");

            if (!AllowedLogoContentTypes.Contains(file.ContentType))
                return Results.BadRequest($"Logo must be one of: {string.Join(", ", AllowedLogoContentTypes)}.");

            var uploadRoot = config["Storage:UploadRoot"] ?? "uploads";
            var logosDir = Path.Combine(uploadRoot, "logos");
            Directory.CreateDirectory(logosDir);

            var extension = file.ContentType switch
            {
                "image/png" => ".png",
                "image/jpeg" => ".jpg",
                "image/svg+xml" => ".svg",
                _ => throw new UnreachableException(),
            };
            // Each upload gets its own filename (not a fixed "{id}{extension}")
            // so replacing the logo actually changes the URL every consumer
            // builds via api.logoUrl(eventId, branding.logoVersion) - a
            // reused URL would otherwise keep serving the browser's cached
            // copy of the old image forever, since the <img> element's src
            // never changes and so never re-fetches.
            var fileName = $"{id}-{DateTimeOffset.UtcNow.ToUnixTimeMilliseconds()}{extension}";
            var fullPath = Path.Combine(logosDir, fileName);

            await using (var stream = File.Create(fullPath))
            {
                await file.CopyToAsync(stream);
            }

            var previousPath = eventEntity.LogoPath;
            var previousDisplay = eventEntity.LogoDisplayPath;
            var relativePath = Path.Combine("logos", fileName).Replace('\\', '/');
            eventEntity.SetLogoPath(relativePath);
            // Neues Original: die aufbereitete Fassung (E-50) liefert die Turnierleitung gleich nach.
            eventEntity.SetLogoDisplay(null, null);
            await db.SaveChangesAsync();

            DeleteUpload(uploadRoot, previousPath);
            DeleteUpload(uploadRoot, previousDisplay);

            await hub.Clients.Group(GameHub.LeinwandGroupName(id)).SendAsync("brandingUpdated");
            return Results.Ok(eventEntity);
        }).DisableAntiforgery();

        // E-50: aufbereitete Fassung (Rand weg, PNG) samt Darstellung als JSON.
        // Die Auswertung läuft im Browser der Turnierleitung (offline, ohne Zusatzprogramme).
        events.MapPost("/{id:guid}/logo/display", async (Guid id, HttpRequest http, DartsDbContext db, IConfiguration config, IHubContext<GameHub> hub) =>
        {
            var eventEntity = await db.Events.FindAsync(id);
            if (eventEntity is null)
                return Results.NotFound();
            if (eventEntity.LogoPath is null)
                return Results.BadRequest("Erst ein Logo hochladen.");
            var form = await http.ReadFormAsync();
            var file = form.Files["file"];
            var style = form["style"].ToString();
            if (file is null || file.Length == 0 || file.ContentType != "image/png")
                return Results.BadRequest("Aufbereitetes Logo muss ein PNG sein.");
            if (string.IsNullOrWhiteSpace(style) || style.Length > 4000)
                return Results.BadRequest("Darstellung fehlt.");

            var uploadRoot = config["Storage:UploadRoot"] ?? "uploads";
            Directory.CreateDirectory(Path.Combine(uploadRoot, "logos"));
            var fileName = $"{id}-display-{DateTimeOffset.UtcNow.ToUnixTimeMilliseconds()}.png";
            await using (var stream = File.Create(Path.Combine(uploadRoot, "logos", fileName)))
            {
                await file.CopyToAsync(stream);
            }
            var previous = eventEntity.LogoDisplayPath;
            eventEntity.SetLogoDisplay($"logos/{fileName}", style);
            await db.SaveChangesAsync();
            DeleteUpload(uploadRoot, previous);
            await hub.Clients.Group(GameHub.LeinwandGroupName(id)).SendAsync("brandingUpdated");
            return Results.Ok(eventEntity);
        }).DisableAntiforgery();

        // E-46: Welcome-Video hochladen (MP4, direkt als Body – große Dateien, kein Formular).
        events.MapPut("/{id:guid}/welcome-video", async (Guid id, HttpRequest http, DartsDbContext db, IConfiguration config, IHubContext<GameHub> hub) =>
        {
            var eventEntity = await db.Events.FindAsync(id);
            if (eventEntity is null)
                return Results.NotFound();
            if (http.ContentType != "video/mp4")
                return Results.BadRequest("Das Welcome-Video muss eine MP4-Datei sein.");
            var sizeFeature = http.HttpContext.Features.Get<Microsoft.AspNetCore.Http.Features.IHttpMaxRequestBodySizeFeature>();
            if (sizeFeature is { IsReadOnly: false })
                sizeFeature.MaxRequestBodySize = MaxWelcomeVideoBytes;

            var uploadRoot = config["Storage:UploadRoot"] ?? "uploads";
            Directory.CreateDirectory(Path.Combine(uploadRoot, "welcome"));
            var fileName = $"{id}-{DateTimeOffset.UtcNow.ToUnixTimeMilliseconds()}.mp4";
            var fullPath = Path.Combine(uploadRoot, "welcome", fileName);
            await using (var stream = File.Create(fullPath))
            {
                await http.Body.CopyToAsync(stream);
            }
            if (new FileInfo(fullPath).Length == 0)
            {
                File.Delete(fullPath);
                return Results.BadRequest("Die Datei ist leer.");
            }
            var previous = eventEntity.WelcomeVideoPath;
            eventEntity.SetWelcomeVideo($"welcome/{fileName}");
            await db.SaveChangesAsync();
            DeleteUpload(uploadRoot, previous);
            await hub.Clients.Group(GameHub.LeinwandGroupName(id)).SendAsync("brandingUpdated");
            return Results.Ok(new { welcomeVideoVersion = fileName });
        }).DisableAntiforgery();

        events.MapDelete("/{id:guid}/welcome-video", async (Guid id, DartsDbContext db, IConfiguration config, IHubContext<GameHub> hub) =>
        {
            var eventEntity = await db.Events.FindAsync(id);
            if (eventEntity is null)
                return Results.NotFound();
            var previous = eventEntity.WelcomeVideoPath;
            eventEntity.SetWelcomeVideo(null);
            await db.SaveChangesAsync();
            DeleteUpload(config["Storage:UploadRoot"] ?? "uploads", previous);
            await hub.Clients.Group(GameHub.LeinwandGroupName(id)).SendAsync("brandingUpdated");
            return Results.NoContent();
        });

        // Anonym (Leinwand ohne Anmeldung); mit Range, damit das Video sauber läuft und springt.
        app.MapGet("/api/events/{id:guid}/welcome-video", async (Guid id, DartsDbContext db, IConfiguration config) =>
        {
            var eventEntity = await db.Events.FindAsync(id);
            if (eventEntity?.WelcomeVideoPath is null)
                return Results.NotFound();
            var fullPath = Path.GetFullPath(Path.Combine(config["Storage:UploadRoot"] ?? "uploads", eventEntity.WelcomeVideoPath));
            return File.Exists(fullPath) ? Results.File(fullPath, "video/mp4", enableRangeProcessing: true) : Results.NotFound();
        });

        // E-50: nur die Darstellung ändern (Art, Innenabstand).
        events.MapPut("/{id:guid}/logo/style", async (Guid id, SetLogoStyleRequest request, DartsDbContext db, IHubContext<GameHub> hub) =>
        {
            var eventEntity = await db.Events.FindAsync(id);
            if (eventEntity is null)
                return Results.NotFound();
            if (string.IsNullOrWhiteSpace(request.Style) || request.Style.Length > 4000)
                return Results.BadRequest("Darstellung fehlt.");
            eventEntity.SetLogoStyle(request.Style);
            await db.SaveChangesAsync();
            await hub.Clients.Group(GameHub.LeinwandGroupName(id)).SendAsync("brandingUpdated");
            return Results.Ok(eventEntity);
        });

        // Anonymous - a plain <img src> can't send an Authorization header,
        // and public displays (Leinwand, Board-Monitor, Tablet) need to show
        // the customer logo without a Regie login too.
        // E-50: Standard ist die aufbereitete Fassung, ?original=true das hochgeladene Original.
        app.MapGet("/api/events/{id:guid}/logo", async (Guid id, bool? original, DartsDbContext db, IConfiguration config) =>
        {
            var eventEntity = await db.Events.FindAsync(id);
            if (eventEntity?.LogoPath is null)
                return Results.NotFound();

            var uploadRoot = config["Storage:UploadRoot"] ?? "uploads";
            var path = original == true ? eventEntity.LogoPath : eventEntity.LogoDisplayPath ?? eventEntity.LogoPath;
            var fullPath = Path.GetFullPath(Path.Combine(uploadRoot, path));
            if (!File.Exists(fullPath))
                return Results.NotFound();

            var contentType = Path.GetExtension(fullPath) switch
            {
                ".png" => "image/png",
                ".jpg" => "image/jpeg",
                ".svg" => "image/svg+xml",
                _ => "application/octet-stream",
            };
            return Results.File(fullPath, contentType);
        });

        // Anonymous - lets public displays (Leinwand, Board-Monitor, Tablet)
        // apply the customer's brand colors, logo and event name without a
        // Regie login.
        app.MapGet("/api/events/{id:guid}/branding", async (Guid id, DartsDbContext db) =>
        {
            var eventEntity = await db.Events.FindAsync(id);
            return eventEntity is null
                ? Results.NotFound()
                : Results.Ok(new EventBrandingDto(
                    eventEntity.Name,
                    eventEntity.PrimaryColor,
                    eventEntity.SecondaryColor,
                    eventEntity.LogoPath is not null,
                    LogoVersion(eventEntity),
                    eventEntity.LogoStyle));
        });

        // Status frei wählbar (wie im alten System), mit einer Ausnahme
        // (P1-04, E-52): Pro Laptop genau ein aktives Event. Ist schon ein
        // anderes aktiv, schaltet der Server nur mit ConfirmSwitch um
        // (Rückfrage in der Turnierleitung) und legt das bisher aktive
        // Event ins Archiv. Ohne Bestätigung: 409 mit dem aktiven Event.
        events.MapPut("/{id:guid}/status", async (Guid id, SetEventStatusRequest request, DartsDbContext db) =>
        {
            var eventEntity = await db.Events.FindAsync(id);
            if (eventEntity is null)
                return Results.NotFound();

            if (request.Status == EventStatus.Active)
            {
                var othersActive = await db.Events
                    .Where(e => e.Id != id && e.Status == EventStatus.Active)
                    .ToListAsync();
                if (othersActive.Count > 0 && !request.ConfirmSwitch)
                {
                    var active = othersActive[0];
                    return Results.Conflict(new ActiveEventConflictDto(
                        $"„{active.Name}“ ist gerade aktiv. Umschalten nur mit Bestätigung.", active.Id, active.Name));
                }
                foreach (var other in othersActive)
                    other.SetStatus(EventStatus.Archived);
            }

            eventEntity.SetStatus(request.Status);
            await db.SaveChangesAsync();
            return Results.Ok(eventEntity);
        });

        // Anonymous - lets a Board-Monitor use one fixed URL
        // (?boardmonitor=current) across events instead of needing its
        // homepage/bookmark re-typed on the device for every new event
        // (the actual per-board assignment already happens from the Regie,
        // see the /devices/unassigned + /assign endpoints - this closes
        // the remaining "wrong eventId baked into the URL" friction).
        // The status endpoint above keeps exactly one event Active (P1-04);
        // should older data still hold several, the latest EventDate wins.
        app.MapGet("/api/events/current", async (DartsDbContext db) =>
        {
            var current = await db.Events
                .Where(e => e.Status == EventStatus.Active)
                .OrderByDescending(e => e.EventDate)
                .FirstOrDefaultAsync();

            return current is null ? Results.NotFound() : Results.Ok(new { current.Id });
        });
    }

    private static string EscapeCsv(string value) =>
        value.Contains(',') || value.Contains('"')
            ? $"\"{value.Replace("\"", "\"\"")}\""
            : value;

    /// <summary>Kennung für den Browser-Cache: Dateiname der gezeigten Fassung (E-50).</summary>
    public static string? LogoVersion(LetsPlayDarts.Domain.Entities.Event ev) =>
        ev.LogoDisplayPath is { } d ? Path.GetFileName(d) : ev.LogoPath is { } p ? Path.GetFileName(p) : null;

    private static void DeleteUpload(string uploadRoot, string? relative)
    {
        if (relative is null) return;
        var full = Path.GetFullPath(Path.Combine(uploadRoot, relative));
        if (File.Exists(full))
            File.Delete(full);
    }
}

/// <param name="ConfirmSwitch">Rückfrage bestätigt: anderes aktives Event ins Archiv legen (P1-04).</param>
public record SetEventStatusRequest(EventStatus Status, bool ConfirmSwitch = false);

public record ActiveEventConflictDto(string Message, Guid ActiveEventId, string ActiveEventName);

public record CreateEventRequest(string Name, string CustomerName, DateTime EventDate, string Location, int? PlannedBoardCount = null, string? Note = null);

public record EditEventRequest(string Name, string CustomerName, DateTime EventDate, string Location, string? Note = null);

public record CreatePlayerRequest(string FirstName, string LastName, string? Nickname);


public record CreateBoardRequest(int Number, string? LocationDescription, string? Name = null);

public record RenameBoardRequest(string? Name);

public record SetPlannedBoardCountRequest(int? PlannedBoardCount);

public record SetBrandingRequest(string? PrimaryColor, string? SecondaryColor);

public record EventBrandingDto(string Name, string? PrimaryColor, string? SecondaryColor, bool HasLogo, string? LogoVersion, string? LogoStyle = null);

public record SetLogoStyleRequest(string Style);
