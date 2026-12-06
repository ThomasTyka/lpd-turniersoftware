using LetsPlayDarts.Api.Endpoints;
using LetsPlayDarts.Api.Realtime;
using LetsPlayDarts.Domain.Entities;
using LetsPlayDarts.Domain.Enums;
using LetsPlayDarts.Infrastructure;
using Microsoft.AspNetCore.SignalR;
using Microsoft.EntityFrameworkCore;

namespace LetsPlayDarts.Api.Knockout;

/// <summary>
/// Paket 5 – K.O.-Runden: Einrichten, Baum, Tauschen/Ersetzen, Boards und
/// Durchgänge, Freigabe (Turnierleitung) sowie Abruf und Start am Tablet.
/// </summary>
public static class KoEndpoints
{
    public static void MapKoEndpoints(this WebApplication app)
    {
        // Anonym: Baum und Spiele für Leinwand und Tablet.
        app.MapGet("/api/events/{eventId:guid}/ko", async (Guid eventId, bool? legs, DartsDbContext db) =>
        {
            var tournament = await TournamentOfAsync(db, eventId);
            return tournament is null ? Results.NotFound() : Results.Ok(await KoService.StateAsync(db, tournament, legs ?? false));
        });

        var ko = app.MapGroup("/api/events/{eventId:guid}/ko").RequireAuthorization();

        // P5-01: Einrichten → kompletter Baum bis zum Finale.
        ko.MapPost("/setup", async (Guid eventId, KoSetupRequest request, DartsDbContext db, IHubContext<GameHub> hub) =>
            await RunAsync(db, hub, eventId, async t =>
                await KoService.CreateAsync(db, t, request.FinalPlayers,
                    new KoRoundConfig(request.GamesRoundOne, request.AdvancePerGame, request.BestOf, request.Rounds),
                    request.BestOf, request.Rounds, request.ThirdPlace)));

        // Ganzen Baum verwerfen (nur solange nichts freigegeben ist).
        ko.MapDelete("/", async (Guid eventId, DartsDbContext db, IHubContext<GameHub> hub) =>
            await RunAsync(db, hub, eventId, async t =>
            {
                if (await db.KoGames.AnyAsync(g => g.TournamentId == t.Id && g.Released))
                    throw new InvalidOperationException("Es ist schon etwas freigegeben – der Baum lässt sich nicht mehr verwerfen.");
                db.KoGames.RemoveRange(db.KoGames.Where(g => g.TournamentId == t.Id));
                db.KoRounds.RemoveRange(db.KoRounds.Where(r => r.TournamentId == t.Id));
                await db.SaveChangesAsync();
            }));

        // Runde ändern: Aufbau (baut diese und alle folgenden neu) und/oder Name (P5-06).
        ko.MapPut("/rounds/{number:int}", async (Guid eventId, int number, KoRoundRequest request, DartsDbContext db, IHubContext<GameHub> hub) =>
            await RunAsync(db, hub, eventId, async t =>
            {
                var round = await db.KoRounds.FirstOrDefaultAsync(r => r.TournamentId == t.Id && r.Number == number)
                    ?? throw new KeyNotFoundException("Runde nicht gefunden.");
                var name = request.Name;
                if (round.GameCount != request.GameCount || round.AdvancePerGame != request.AdvancePerGame || round.BestOf != request.BestOf || round.Rounds != request.Rounds)
                    await KoService.ReconfigureAsync(db, t, number, new KoRoundConfig(request.GameCount, request.AdvancePerGame, request.BestOf, request.Rounds));
                round = await db.KoRounds.FirstAsync(r => r.TournamentId == t.Id && r.Number == number);
                round.Rename(name);
                await db.SaveChangesAsync();
            }));

        // P5-07: Runde bzw. Durchgang freigeben.
        ko.MapPost("/rounds/{number:int}/release", async (Guid eventId, int number, KoReleaseRequest request, DartsDbContext db, IHubContext<GameHub> hub) =>
            await RunAsync(db, hub, eventId, async t =>
            {
                if (!t.FinalHasStarted)
                    throw new InvalidOperationException("Erst „Vorrunde beenden“ – dann können K.O.-Spiele freigegeben werden.");
                var games = await db.KoGames.Where(g => g.TournamentId == t.Id && g.RoundNumber == number && (request.Heat == null || g.Heat == request.Heat)).ToListAsync();
                if (games.Count == 0)
                    throw new KeyNotFoundException("Keine Spiele in dieser Runde/diesem Durchgang.");
                foreach (var g in games) g.Release();
                await db.SaveChangesAsync();
            }));

        // P5-05: Board, Durchgang, Haken „Leinwand“ je Spiel.
        ko.MapPut("/games/{gameId:guid}", async (Guid eventId, Guid gameId, KoGamePlanRequest request, DartsDbContext db, IHubContext<GameHub> hub) =>
            await RunAsync(db, hub, eventId, async t =>
            {
                var game = await GameOfAsync(db, t, gameId);
                if (request.ShowOnLeinwand is { } show)
                    game.SetShowOnLeinwand(show);
                if (request.BoardId != game.BoardId || (request.Heat is { } h && h != game.Heat))
                {
                    await EnsureNotStartedAsync(db, game);
                    game.Plan(request.BoardId, request.Heat ?? game.Heat);
                }
                await db.SaveChangesAsync();
            }));

        // P5-04: „Tauschen mit …“ – zwei Spieler derselben Runde.
        ko.MapPost("/games/{gameId:guid}/swap", async (Guid eventId, Guid gameId, KoSwapRequest request, DartsDbContext db, IHubContext<GameHub> hub) =>
            await RunAsync(db, hub, eventId, async t =>
            {
                var game = await GameOfAsync(db, t, gameId);
                var other = await GameOfAsync(db, t, request.OtherGameId);
                if (other.RoundNumber != game.RoundNumber)
                    throw new ArgumentException("Getauscht wird nur innerhalb einer Runde.");
                await EnsureNotStartedAsync(db, game);
                await EnsureNotStartedAsync(db, other);
                var a = game.Slots.FirstOrDefault(s => s.PlayerId == request.PlayerId) ?? throw new ArgumentException("Spieler nicht in diesem Spiel.");
                var b = other.Slots.FirstOrDefault(s => s.PlayerId == request.OtherPlayerId) ?? throw new ArgumentException("Zweiter Spieler nicht in diesem Spiel.");
                if (a == b) return;
                var (pa, ra, pb, rb) = (a.PlayerId!.Value, a.SeedRank, b.PlayerId!.Value, b.SeedRank);
                a.SetManually(pb, rb, KoSlot.MarkSwapped);
                b.SetManually(pa, ra, KoSlot.MarkSwapped);
                game.TouchIfReleased();
                other.TouchIfReleased();
                await db.SaveChangesAsync();
            }));

        // P5-04: „Ersetzen …“ – Nachrücker ab Platz N+1 (Vorschlag: der nächste).
        ko.MapGet("/substitutes", async (Guid eventId, DartsDbContext db) =>
        {
            var t = await TournamentOfAsync(db, eventId);
            if (t is null) return Results.NotFound();
            return Results.Ok(await SubstitutesAsync(db, t));
        });

        ko.MapPost("/games/{gameId:guid}/replace", async (Guid eventId, Guid gameId, KoReplaceRequest request, DartsDbContext db, IHubContext<GameHub> hub) =>
            await RunAsync(db, hub, eventId, async t =>
            {
                var game = await GameOfAsync(db, t, gameId);
                await EnsureNotStartedAsync(db, game);
                var slot = game.Slots.FirstOrDefault(s => s.PlayerId == request.PlayerId) ?? throw new ArgumentException("Spieler nicht in diesem Spiel.");
                var all = await db.KoGames.Where(g => g.TournamentId == t.Id).ToListAsync();
                if (all.Any(g => g.PlayerIds.Contains(request.NewPlayerId)))
                    throw new ArgumentException("Dieser Spieler steht schon im K.O.-Baum.");
                var ranking = await TournamentEndpoints.GetLeaderboardEntriesAsync(t.Id, t.QualificationBestOf, db);
                var rank = ranking.FindIndex(e => e.PlayerId == request.NewPlayerId);
                if (!await db.Players.AnyAsync(p => p.Id == request.NewPlayerId))
                    throw new ArgumentException("Spieler nicht gefunden.");
                slot.SetManually(request.NewPlayerId, rank >= 0 ? rank + 1 : null, KoSlot.MarkReplaced);
                game.TouchIfReleased();
                await db.SaveChangesAsync();
            }));

        // ---- Tablet (ohne Anmeldung, über die Kopplung) ----

        // Was das Tablet an diesem Board zeigt (P5-07, P5-08).
        app.MapGet("/api/boards/{boardId:guid}/ko-assignment", async (Guid boardId, DartsDbContext db) =>
        {
            var board = await db.Boards.FirstOrDefaultAsync(b => b.Id == boardId);
            if (board is null) return Results.NotFound();
            var eventIdValue = db.Entry(board).Property<Guid?>("EventId").CurrentValue;
            var tournament = eventIdValue is { } evId ? await TournamentOfAsync(db, evId) : null;
            if (tournament is null || !tournament.FinalHasStarted)
                return Results.Ok(new KoAssignmentDto(false, null));

            var next = await KoService.NextForBoardAsync(db, boardId);
            if (next is null)
                return Results.Ok(new KoAssignmentDto(true, null));

            var round = await db.KoRounds.FirstAsync(r => r.TournamentId == next.TournamentId && r.Number == next.RoundNumber);
            var rounds = await db.KoRounds.CountAsync(r => r.TournamentId == next.TournamentId);
            var inRound = await db.KoGames.Where(g => g.TournamentId == next.TournamentId && g.RoundNumber == next.RoundNumber && !g.IsThirdPlace).ToListAsync();
            var legs = await db.Games.Where(g => g.KoGameId == next.Id).ToListAsync();
            var ids = next.PlayerIds.ToList();
            var names = await db.Players.Where(p => ids.Contains(p.Id)).ToDictionaryAsync(p => p.Id, p => p.DisplayName);
            var roundName = next.IsThirdPlace ? KoPlanner.ThirdPlaceName : round.CustomName ?? KoPlanner.AutoName(inRound.Sum(g => g.Slots.Count), round.Number == rounds);
            return Results.Ok(new KoAssignmentDto(true, new KoAssignmentGameDto(
                next.Id,
                roundName,
                next.IsThirdPlace || round.Number == rounds ? null : $"Spiel {next.Position + 1}",
                !next.IsThirdPlace && round.Number == rounds,
                KoService.IsBestOfMatch(next, round) ? round.BestOf : 1,
                legs.Count + 1,
                KoService.LegWins(legs).Select(w => new KoLegWinDto(w.Key, w.Value)).ToList(),
                KoService.AdvanceOf(next, round),
                next.Slots.OrderBy(s => s.Index).Where(s => s.PlayerId is not null).Select(s => new PairingPlayerDto(s.PlayerId!.Value, names.GetValueOrDefault(s.PlayerId!.Value, "?"))).ToList(),
                UtcTime.Of(next.ChangedAfterReleaseAt))));
        });

        // „Spiel starten“ am Tablet (P5-08): nächster Satz des freigegebenen Spiels.
        app.MapPost("/api/events/{eventId:guid}/devices/{clientDeviceId:guid}/ko-start", async (
            Guid eventId, Guid clientDeviceId, KoStartRequest request, DartsDbContext db, IHubContext<GameHub> hub) =>
        {
            var device = await db.Devices.FirstOrDefaultAsync(d => d.EventId == eventId && d.ClientDeviceId == clientDeviceId);
            if (device is null || device.IsExpired || device.Type != DeviceType.Tablet)
                return Results.NotFound("Dieses Tablet ist keinem Board zugeordnet.");
            var koGame = await db.KoGames.FirstOrDefaultAsync(g => g.Id == request.KoGameId);
            if (koGame is null || koGame.BoardId != device.BoardId)
                return Results.Conflict("Dieses Spiel gehört nicht (mehr) an dieses Board.");
            var tournament = await db.Tournaments.FirstAsync(t => t.Id == koGame.TournamentId);
            if (await db.Games.AnyAsync(g => g.BoardId == device.BoardId && g.Status == GameStatus.InProgress))
                return Results.Conflict("An diesem Board läuft noch ein Spiel.");
            var busy = await GameEndpoints.FindPlayerAlreadyInProgressAsync(db, koGame.PlayerIds);
            if (busy is not null)
                return Results.Conflict($"{busy} spielt noch an einem anderen Board.");

            try
            {
                var board = await db.Boards.FirstAsync(b => b.Id == device.BoardId);
                var game = await KoService.StartLegAsync(db, koGame, tournament);
                var autoClosed = await GameClosing.PrepareBoardForNewGameAsync(db, board, game.Entries.Select(e => e.PlayerId).ToList());
                db.Games.Add(game);
                await db.SaveChangesAsync();
                await GameClosing.BroadcastAsync(autoClosed, db, hub);
                var dto = await GameEndpoints.ToDtoAsync(game, db);
                await hub.Clients.Group(GameHub.BoardGroupName(game.BoardId)).SendAsync("gameStarted", dto);
                await KoService.NotifyAsync(db, hub, tournament.Id);
                return Results.Ok(dto);
            }
            catch (InvalidOperationException ex)
            {
                return Results.Conflict(ex.Message);
            }
        });
    }

    private static async Task<IResult> RunAsync(DartsDbContext db, IHubContext<GameHub> hub, Guid eventId, Func<Tournament, Task> action)
    {
        var tournament = await TournamentOfAsync(db, eventId);
        if (tournament is null)
            return Results.NotFound("Für dieses Event gibt es kein Turnier.");
        try
        {
            await action(tournament);
        }
        catch (KeyNotFoundException ex)
        {
            return Results.NotFound(ex.Message);
        }
        catch (ArgumentException ex)
        {
            return Results.BadRequest(ex.Message);
        }
        catch (InvalidOperationException ex)
        {
            return Results.Conflict(ex.Message);
        }
        await KoService.NotifyAsync(db, hub, tournament.Id);
        return Results.Ok(await KoService.StateAsync(db, tournament, false));
    }

    /// <summary>Das (einzige) Turnier des Events.</summary>
    public static async Task<Tournament?> TournamentOfAsync(DartsDbContext db, Guid eventId) =>
        await db.Tournaments.Where(t => EF.Property<Guid>(t, "EventId") == eventId && t.Status != TournamentStatus.Cancelled)
            .OrderBy(t => t.Status == TournamentStatus.Draft ? 1 : 0)
            .FirstOrDefaultAsync();

    private static async Task<KoGame> GameOfAsync(DartsDbContext db, Tournament t, Guid gameId) =>
        await db.KoGames.FirstOrDefaultAsync(g => g.Id == gameId && g.TournamentId == t.Id)
        ?? throw new KeyNotFoundException("Spiel nicht gefunden.");

    private static async Task EnsureNotStartedAsync(DartsDbContext db, KoGame game)
    {
        if (await db.Games.AnyAsync(g => g.KoGameId == game.Id))
            throw new InvalidOperationException("Das Spiel läuft schon – Änderungen sind gesperrt.");
    }

    private static async Task<List<KoSubstituteDto>> SubstitutesAsync(DartsDbContext db, Tournament t)
    {
        var games = await db.KoGames.Where(g => g.TournamentId == t.Id).ToListAsync();
        var inBracket = games.SelectMany(g => g.PlayerIds).ToHashSet();
        var finalPlayers = games.Where(g => g.RoundNumber == 1).Sum(g => g.Slots.Count);
        var ranking = await TournamentEndpoints.GetLeaderboardEntriesAsync(t.Id, t.QualificationBestOf, db);
        var list = ranking
            .Select((e, i) => (e, rank: i + 1))
            .Where(x => x.rank > finalPlayers && !inBracket.Contains(x.e.PlayerId))
            .Select(x => new KoSubstituteDto(x.e.PlayerId, x.e.PlayerName, x.rank, x.e.Score, false))
            .ToList();
        // Spieler ohne Vorrunden-Spiel stehen ganz hinten (freie Wahl, P5-04).
        var rankedIds = ranking.Select(e => e.PlayerId).ToHashSet();
        var eventId = await KoService.EventIdOfAsync(db, t.Id);
        var others = await db.Players.Where(p => EF.Property<Guid>(p, "EventId") == eventId).ToListAsync();
        list.AddRange(others.Where(p => !rankedIds.Contains(p.Id) && !inBracket.Contains(p.Id))
            .OrderBy(p => p.DisplayName)
            .Select(p => new KoSubstituteDto(p.Id, p.DisplayName, null, null, false)));
        if (list.Count > 0) list[0] = list[0] with { Suggested = true };
        return list;
    }
}

public record KoSetupRequest(int FinalPlayers, int GamesRoundOne, int AdvancePerGame, int BestOf, int Rounds, bool ThirdPlace);

public record KoRoundRequest(int GameCount, int AdvancePerGame, int BestOf, int Rounds, string? Name);

public record KoReleaseRequest(int? Heat);

public record KoGamePlanRequest(Guid? BoardId, int? Heat, bool? ShowOnLeinwand);

public record KoSwapRequest(Guid PlayerId, Guid OtherGameId, Guid OtherPlayerId);

public record KoReplaceRequest(Guid PlayerId, Guid NewPlayerId);

public record KoStartRequest(Guid KoGameId);

public record KoSubstituteDto(Guid PlayerId, string Name, int? Rank, int? Score, bool Suggested);

public record KoAssignmentDto(bool FinalStarted, KoAssignmentGameDto? Game);

public record KoAssignmentGameDto(Guid KoGameId, string RoundName, string? GameLabel, bool IsFinal, int BestOf, int LegNumber,
    List<KoLegWinDto> LegWins, int Advance, List<PairingPlayerDto> Players, DateTime? ChangedAt);
