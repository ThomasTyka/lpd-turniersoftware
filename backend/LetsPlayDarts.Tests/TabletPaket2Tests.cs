using System.Net;
using System.Net.Http.Headers;
using System.Net.Http.Json;
using System.Text.Json;
using System.Text.Json.Serialization;
using LetsPlayDarts.Api.Endpoints;
using LetsPlayDarts.Domain.Enums;
using LetsPlayDarts.Infrastructure;
using Microsoft.EntityFrameworkCore;
using Microsoft.Extensions.DependencyInjection;

namespace LetsPlayDarts.Tests;

/// <summary>
/// Paket 2 (Tablet): „Spiel beenden“ (P2-14), automatisches Beenden (E-06),
/// „Gleiche Spieler“ (P2-07), Markierung „geändert“ (P2-09), Belegung mit
/// Boardnummer (P2-06), Einstellungen nur in der Turnierleitung (E-02) und
/// der Fehler F-01 (K.O.-/Gruppenbaum nach Tablet-Eingabe).
/// </summary>
public class TabletPaket2Tests(TestApp app) : IClassFixture<TestApp>
{
    private static readonly JsonSerializerOptions Json = new(JsonSerializerDefaults.Web) { Converters = { new JsonStringEnumConverter() } };

    private readonly HttpClient _client = app.CreateClient();

    private HttpClient Regie()
    {
        var c = app.CreateClient();
        c.DefaultRequestHeaders.Authorization = new AuthenticationHeaderValue("Bearer", app.CreateToken());
        return c;
    }

    private async Task<GameDto> Throw(Fixture f, Guid playerId, int score)
    {
        var r = await _client.PostAsJsonAsync(f.TurnsUrl, new { playerId, score, clientTurnId = Guid.NewGuid() });
        Assert.Equal(HttpStatusCode.OK, r.StatusCode);
        return (await r.Content.ReadFromJsonAsync<GameDto>(Json))!;
    }

    /// <summary>Spielt alle Runden; der erste Spieler gewinnt (60 gegen 20).</summary>
    private async Task<GameDto> PlayToEnd(Fixture f, int rounds)
    {
        GameDto g = null!;
        for (var r = 0; r < rounds; r++)
            for (var i = 0; i < f.PlayerIds.Count; i++)
                g = await Throw(f, f.PlayerIds[i], i == 0 ? 60 : 20);
        return g;
    }

    private async Task<List<LeaderboardEntryDto>> Leaderboard(Fixture f) =>
        (await Regie().GetFromJsonAsync<List<LeaderboardEntryDto>>($"/api/events/{f.EventId}/tournaments/{f.TournamentId}/leaderboard", Json))!;

    private async Task<T> InDb<T>(Func<DartsDbContext, Task<T>> read)
    {
        using var scope = app.Services.CreateScope();
        return await read(scope.ServiceProvider.GetRequiredService<DartsDbContext>());
    }

    [Fact]
    public async Task Fertiges_Spiel_zaehlt_erst_nach_Spiel_beenden_in_der_Rangliste()
    {
        var f = await app.SeedGameAsync(playerCount: 2, rounds: 1);
        var g = await PlayToEnd(f, rounds: 1);

        Assert.Equal(GameStatus.Finished, g.Status);
        Assert.Null(g.ClosedAt);
        Assert.Empty(await Leaderboard(f));

        var close = await _client.PostAsync($"{f.DeviceUrl}/games/close", null);
        Assert.Equal(HttpStatusCode.OK, close.StatusCode);
        var closed = (await close.Content.ReadFromJsonAsync<GameDto>(Json))!;
        Assert.NotNull(closed.ClosedAt);
        Assert.False(closed.AutoClosed);
        Assert.Equal(2, (await Leaderboard(f)).Count);
    }

    [Fact]
    public async Task Vor_Spiel_beenden_darf_das_Tablet_korrigieren_danach_nicht_mehr()
    {
        var f = await app.SeedGameAsync(playerCount: 2, rounds: 1);
        await PlayToEnd(f, rounds: 1);

        var edit = await _client.PostAsJsonAsync($"{f.DeviceUrl}/turns/edit", new { playerId = f.PlayerIds[1], throwIndex = 0, score = 99 });
        Assert.Equal(HttpStatusCode.OK, edit.StatusCode);
        var g = (await edit.Content.ReadFromJsonAsync<GameDto>(Json))!;
        Assert.Equal(GameStatus.Finished, g.Status); // bleibt fertig, Siegerehrung bleibt
        Assert.Equal([0], g.Entries.Single(e => e.PlayerId == f.PlayerIds[1]).EditedRounds);

        await _client.PostAsync($"{f.DeviceUrl}/games/close", null);
        var editAfter = await _client.PostAsJsonAsync($"{f.DeviceUrl}/turns/edit", new { playerId = f.PlayerIds[1], throwIndex = 0, score = 10 });
        Assert.Equal(HttpStatusCode.BadRequest, editAfter.StatusCode);
    }

    [Fact]
    public async Task Neues_Spiel_am_Board_beendet_das_alte_automatisch_mit_Hinweis()
    {
        var f = await app.SeedGameAsync(playerCount: 2, rounds: 1);
        await PlayToEnd(f, rounds: 1);

        var start = await _client.PostAsJsonAsync($"/api/tournaments/{f.TournamentId}/games", new { boardId = f.BoardId, playerIds = f.PlayerIds });
        Assert.Equal(HttpStatusCode.Created, start.StatusCode);

        var old = await InDb(db => db.Games.AsNoTracking().FirstAsync(x => x.Id == f.GameId));
        Assert.True(old.IsClosed);
        Assert.True(old.AutoClosed);
        Assert.Equal(2, (await Leaderboard(f)).Count);

        var notices = await Regie().GetFromJsonAsync<List<AutoClosedNoticeDto>>($"/api/events/{f.EventId}/notices/auto-closed", Json);
        var notice = Assert.Single(notices!);
        Assert.Equal(1, notice.BoardNumber);

        var ack = await Regie().PostAsync($"/api/events/{f.EventId}/notices/auto-closed/{f.GameId}/ack", null);
        Assert.Equal(HttpStatusCode.NoContent, ack.StatusCode);
        Assert.Empty((await Regie().GetFromJsonAsync<List<AutoClosedNoticeDto>>($"/api/events/{f.EventId}/notices/auto-closed", Json))!);
    }

    [Fact]
    public async Task Nach_fuenf_Minuten_wird_ein_fertiges_Spiel_automatisch_beendet()
    {
        var f = await app.SeedGameAsync(playerCount: 1, rounds: 1);
        await PlayToEnd(f, rounds: 1);

        var tooEarly = await InDb(db => GameClosing.CloseStaleAsync(db, DateTime.UtcNow.AddMinutes(4)));
        Assert.DoesNotContain(tooEarly, g => g.Id == f.GameId);

        var closed = await InDb(db => GameClosing.CloseStaleAsync(db, DateTime.UtcNow.AddMinutes(6)));
        Assert.Contains(closed, g => g.Id == f.GameId && g.AutoClosed);
    }

    [Fact]
    public async Task Gleiche_Spieler_kennt_auch_die_Spieler_eines_abgebrochenen_Spiels()
    {
        var f = await app.SeedGameAsync(playerCount: 3, rounds: 3);
        // Spiel über die normale Anlage starten, damit das Board sich die Spieler merkt.
        await InDb(async db => { db.Games.Remove(await db.Games.FirstAsync(g => g.Id == f.GameId)); return await db.SaveChangesAsync(); });
        var order = new[] { f.PlayerIds[2], f.PlayerIds[0], f.PlayerIds[1] };
        var start = await _client.PostAsJsonAsync($"/api/tournaments/{f.TournamentId}/games", new { boardId = f.BoardId, playerIds = order });
        Assert.Equal(HttpStatusCode.Created, start.StatusCode);

        var cancel = await _client.PostAsync($"{f.DeviceUrl}/games/cancel", null);
        Assert.Equal(HttpStatusCode.NoContent, cancel.StatusCode);

        var last = await _client.GetFromJsonAsync<List<PairingPlayerDto>>($"/api/boards/{f.BoardId}/last-players", Json);
        Assert.Equal(order, last!.Select(p => p.Id));
    }

    [Fact]
    public async Task Belegung_nennt_die_Boardnummer()
    {
        var f = await app.SeedGameAsync(playerCount: 2, rounds: 3);

        var playing = await _client.GetFromJsonAsync<List<PlayingPlayerDto>>($"/api/events/{f.EventId}/players/playing", Json);

        Assert.Equal(2, playing!.Count);
        Assert.All(playing, p => Assert.Equal(1, p.BoardNumber));
    }

    [Fact]
    public async Task Tablet_ohne_Anmeldung_legt_keine_Turniere_an_und_aendert_keine_Einstellungen()
    {
        var f = await app.SeedGameAsync();

        var create = await _client.PostAsJsonAsync($"/api/events/{f.EventId}/tournaments", new { qualificationMode = "Highscore", qualificationRounds = 3, finalMode = "Highscore", finalRounds = 3 });
        var settings = await _client.PutAsJsonAsync($"/api/events/{f.EventId}/tournaments/{f.TournamentId}/qualification-settings", new { mode = "Highscore", rounds = 7 });

        Assert.Equal(HttpStatusCode.Unauthorized, create.StatusCode);
        Assert.Equal(HttpStatusCode.Unauthorized, settings.StatusCode);
    }

    [Fact]
    public async Task F01_KO_Spiel_am_Tablet_beendet_schaltet_den_Baum_weiter()
    {
        var f = await app.SeedGameAsync(playerCount: 2, rounds: 2, kind: GameKind.Knockout);

        await PlayToEnd(f, rounds: 2);

        var ko = await InDb(db => db.KoGames.AsNoTracking().FirstAsync(m => m.Id == f.KoGameId));
        Assert.Equal(f.PlayerIds[0], ko.ResultPlayerIds[0]);
    }

    [Fact]
    public async Task F01_Gruppenspiel_am_Tablet_beendet_entscheidet_die_Gruppe()
    {
        var f = await app.SeedGameAsync(playerCount: 3, rounds: 1, kind: GameKind.Group);

        await PlayToEnd(f, rounds: 1);

        var ko = await InDb(db => db.KoGames.AsNoTracking().FirstAsync(g => g.Id == f.KoGameId));
        Assert.Equal(f.PlayerIds[0], ko.ResultPlayerIds[0]);
    }

    [Fact]
    public async Task F01_Gleichstand_wird_Shootout_und_Korrektur_entscheidet_ebenfalls()
    {
        var f = await app.SeedGameAsync(playerCount: 2, rounds: 1, kind: GameKind.Knockout);
        // Gleichstand – Shootout statt Sieger (P5-09).
        await Throw(f, f.PlayerIds[0], 50);
        await Throw(f, f.PlayerIds[1], 50);
        var game = await InDb(db => db.Games.AsNoTracking().FirstAsync(g => g.Id == f.GameId));
        Assert.Equal(GameStatus.InProgress, game.Status);
        Assert.Equal(2, game.ShootoutPlayerIds.Count);
        Assert.Empty((await InDb(db => db.KoGames.AsNoTracking().FirstAsync(m => m.Id == f.KoGameId))).ResultPlayerIds);

        var edit = await _client.PostAsJsonAsync($"{f.DeviceUrl}/turns/edit", new { playerId = f.PlayerIds[1], throwIndex = 0, score = 70 });
        Assert.Equal(HttpStatusCode.OK, edit.StatusCode);

        var ko = await InDb(db => db.KoGames.AsNoTracking().FirstAsync(m => m.Id == f.KoGameId));
        Assert.Equal(f.PlayerIds[1], ko.ResultPlayerIds[0]);
    }
}
