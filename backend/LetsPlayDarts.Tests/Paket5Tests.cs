using System.Net;
using System.Net.Http.Headers;
using System.Net.Http.Json;
using System.Text.Json;
using System.Text.Json.Serialization;
using LetsPlayDarts.Api.Endpoints;
using LetsPlayDarts.Api.Knockout;
using LetsPlayDarts.Domain.Entities;
using LetsPlayDarts.Domain.Enums;
using LetsPlayDarts.Domain.ValueObjects;
using LetsPlayDarts.Infrastructure;
using Microsoft.Extensions.DependencyInjection;

namespace LetsPlayDarts.Tests;

/// <summary>
/// Paket 5: Setzliste, fester Baum (über Kreuz), Durchgänge, Freigabe,
/// Tablet-Start, Weiterkommen, Shootout, Best of, Tauschen/Ersetzen.
/// </summary>
public class Paket5Tests(TestApp app) : IClassFixture<TestApp>
{
    private static readonly JsonSerializerOptions Json = new(JsonSerializerDefaults.Web) { Converters = { new JsonStringEnumConverter() } };

    private readonly HttpClient _client = app.CreateClient();

    private HttpClient Regie()
    {
        var c = app.CreateClient();
        c.DefaultRequestHeaders.Authorization = new AuthenticationHeaderValue("Bearer", app.CreateToken());
        return c;
    }

    private record Setup(Guid EventId, Guid TournamentId, List<Guid> PlayersByRank, List<Guid> Boards, List<Guid> Tablets)
    {
        public string Device(int board) => $"/api/events/{EventId}/devices/{Tablets[board]}";
    }

    /// <summary>Event mit beendeter Vorrunde: Spieler 1 hat die meisten Punkte, je Board ein gekoppeltes Tablet.</summary>
    private async Task<Setup> SeedAsync(int players, int boards, int finalRounds = 1)
    {
        _ = app.Server;
        using var scope = app.Services.CreateScope();
        var db = scope.ServiceProvider.GetRequiredService<DartsDbContext>();
        var ev = new Event("K.O.-Test", "Kunde", DateTime.UtcNow.Date, "Halle");
        var boardList = Enumerable.Range(1, boards).Select(n => new Board(n)).ToList();
        foreach (var b in boardList) ev.AddBoard(b);
        var playerList = Enumerable.Range(1, players).Select(i => new Player($"P{i:D2}", "Test")).ToList();
        foreach (var p in playerList) ev.AddPlayer(p);
        var tournament = new Tournament(new GameSettings(GameMode.Highscore, rounds: 1), new GameSettings(GameMode.Highscore, rounds: finalRounds));
        ev.AddTournament(tournament);
        db.Events.Add(ev);

        for (var i = 0; i < players; i++)
        {
            var g = new Game(tournament.Id, boardList[0].Id, GameMode.Highscore, 1, null, [playerList[i].Id]);
            g.RecordTurn(playerList[i].Id, 170 - i);
            g.Close(automatic: false);
            db.Games.Add(g);
        }
        tournament.SetStatus(TournamentStatus.FinalStarted);

        var tablets = boardList.Select(b =>
        {
            var id = Guid.NewGuid();
            db.Devices.Add(new Device(id, ev.Id, DeviceType.Tablet, b.Id));
            return id;
        }).ToList();
        await db.SaveChangesAsync();
        return new Setup(ev.Id, tournament.Id, playerList.Select(p => p.Id).ToList(), boardList.Select(b => b.Id).ToList(), tablets);
    }

    private async Task<KoStateDto> SetupKo(Setup s, int finalPlayers, int games, int advance, int bestOf = 1, bool third = false, int rounds = 1)
    {
        var response = await Regie().PostAsJsonAsync($"/api/events/{s.EventId}/ko/setup",
            new { finalPlayers, gamesRoundOne = games, advancePerGame = advance, bestOf, rounds, thirdPlace = third });
        Assert.True(response.IsSuccessStatusCode, await response.Content.ReadAsStringAsync());
        return (await response.Content.ReadFromJsonAsync<KoStateDto>(Json))!;
    }

    private async Task<KoStateDto> State(Setup s) => (await _client.GetFromJsonAsync<KoStateDto>($"/api/events/{s.EventId}/ko", Json))!;

    private async Task<GameDto> StartAtBoard(Setup s, int board)
    {
        var assignment = (await _client.GetFromJsonAsync<KoAssignmentDto>($"/api/boards/{s.Boards[board]}/ko-assignment", Json))!;
        Assert.NotNull(assignment.Game);
        var start = await _client.PostAsJsonAsync($"{s.Device(board)}/ko-start", new { koGameId = assignment.Game!.KoGameId });
        Assert.True(start.IsSuccessStatusCode, await start.Content.ReadAsStringAsync());
        return (await start.Content.ReadFromJsonAsync<GameDto>(Json))!;
    }

    private async Task<GameDto> Throw(Setup s, int board, Guid player, int score)
    {
        var r = await _client.PostAsJsonAsync($"{s.Device(board)}/turns", new { playerId = player, score });
        if (!r.IsSuccessStatusCode)
        {
            var current = await _client.GetStringAsync($"/api/boards/{s.Boards[board]}/current-game");
            Assert.Fail($"{await r.Content.ReadAsStringAsync()} – Wurf von {player} – Stand: {current}");
        }
        return (await r.Content.ReadFromJsonAsync<GameDto>(Json))!;
    }

    private async Task Close(Setup s, int board) =>
        Assert.Equal(HttpStatusCode.OK, (await _client.PostAsync($"{s.Device(board)}/games/close", null)).StatusCode);

    // ---------------- Rechenregeln ----------------

    [Fact]
    public void Setzliste_1_gegen_1_von_aussen_nach_innen_wie_bisher_platziert()
    {
        var pairs = KoPlanner.SeedFirstRound(16, 8);
        Assert.Equal([[1, 16], [8, 9], [4, 13], [5, 12], [2, 15], [7, 10], [3, 14], [6, 11]], pairs);
        Assert.Equal([[1, 8], [4, 5], [2, 7], [3, 6]], KoPlanner.SeedFirstRound(8, 4));
    }

    [Fact]
    public void Gruppen_der_Reihe_nach()
    {
        Assert.Equal([[1, 5, 9, 13], [2, 6, 10, 14], [3, 7, 11, 15], [4, 8, 12, 16]], KoPlanner.SeedFirstRound(16, 4));
        Assert.Equal([[1, 3, 5, 7], [2, 4, 6, 8]], KoPlanner.SeedFirstRound(8, 2));
    }

    [Fact]
    public void Durchgaenge_gleichmaessig()
    {
        Assert.Equal([4, 4], KoPlanner.HeatSizes(8, 5));
        Assert.Equal([4, 3, 3], KoPlanner.HeatSizes(10, 4));
        Assert.Equal([3], KoPlanner.HeatSizes(3, 8));
    }

    [Fact]
    public void Nach_Gruppen_mit_2_weiter_ueber_Kreuz()
    {
        var sources = KoPlanner.FollowingSources(4, 2, new KoRoundConfig(4, 1, 1, 3));
        Assert.Equal([(0, 1), (1, 2)], sources[0]);
        Assert.Equal([(2, 1), (3, 2)], sources[1]);
        Assert.Equal([(1, 1), (0, 2)], sources[2]);
        Assert.Equal([(3, 1), (2, 2)], sources[3]);
    }

    [Fact]
    public void Rundennamen_englisch()
    {
        Assert.Equal("Round of 16", KoPlanner.AutoName(16, false));
        Assert.Equal("Round of 24", KoPlanner.AutoName(24, false));
        Assert.Equal("Quarter-Final", KoPlanner.AutoName(8, false));
        Assert.Equal("Semi-Final", KoPlanner.AutoName(4, false));
        Assert.Equal("Final", KoPlanner.AutoName(3, true));
    }

    [Fact]
    public void Shootout_nur_an_der_entscheidenden_Grenze()
    {
        var a = Guid.NewGuid(); var b = Guid.NewGuid(); var c = Guid.NewGuid();
        // 3 Spieler, 2 weiter: Gleichstand auf Platz 1/2 ist nicht entscheidend.
        var g = new Game(Guid.NewGuid(), Guid.NewGuid(), GameMode.Highscore, 1, null, [a, b, c], Guid.NewGuid(), 1, 2);
        g.RecordTurn(a, 60); g.RecordTurn(b, 60); g.RecordTurn(c, 20);
        Assert.Equal(GameStatus.Finished, g.Status);

        // Gleichstand auf Platz 2/3 schon: Shootout zwischen b und c, bei erneutem Gleichstand noch eins.
        var h = new Game(Guid.NewGuid(), Guid.NewGuid(), GameMode.Highscore, 1, null, [a, b, c], Guid.NewGuid(), 1, 2);
        h.RecordTurn(a, 60); h.RecordTurn(b, 40); h.RecordTurn(c, 40);
        Assert.Equal(GameStatus.InProgress, h.Status);
        Assert.Equal([b, c], h.ShootoutPlayerIds);
        h.RecordTurn(b, 30); h.RecordTurn(c, 30);
        Assert.Equal(2, h.ShootoutNumber);
        h.RecordTurn(b, 45); h.RecordTurn(c, 26);
        Assert.Equal(GameStatus.Finished, h.Status);
        Assert.Equal([a, b, c], h.GetStandings().Select(e => e.PlayerId));
    }

    // ---------------- Ablauf über die Schnittstellen ----------------

    [Fact]
    public async Task Baum_16_in_4_Gruppen_2_weiter_bis_zum_Finale()
    {
        var s = await SeedAsync(16, 4);
        var state = await SetupKo(s, finalPlayers: 16, games: 4, advance: 2, rounds: 3);

        Assert.Equal(["Round of 16", "Quarter-Final", "Semi-Final", "Final"], state.Rounds.Select(r => r.Name));
        var first = state.Rounds[0].Games;
        Assert.Equal([1, 5, 9, 13], first[0].Slots.Select(x => x.SeedRank!.Value));
        var qf = state.Rounds[1].Games;
        Assert.Equal(["1. Spiel 1", "2. Spiel 2"], qf[0].Slots.Select(x => x.Placeholder!));
        Assert.Equal(["1. Spiel 2", "2. Spiel 1"], qf[2].Slots.Select(x => x.Placeholder!));
        // Finale am mittleren Board.
        Assert.Equal(2, state.Rounds[3].Games.Single().BoardNumber);
    }

    [Fact]
    public async Task Freigabe_Tablet_Start_Weiterkommen_und_Platz_3()
    {
        var s = await SeedAsync(4, 2);
        await SetupKo(s, finalPlayers: 4, games: 2, advance: 1, third: true);

        // Vor der Freigabe: „Nächste Runde wird vorbereitet“.
        var before = (await _client.GetFromJsonAsync<KoAssignmentDto>($"/api/boards/{s.Boards[0]}/ko-assignment", Json))!;
        Assert.True(before.FinalStarted);
        Assert.Null(before.Game);

        Assert.True((await Regie().PostAsJsonAsync($"/api/events/{s.EventId}/ko/rounds/1/release", new { heat = (int?)null })).IsSuccessStatusCode);

        // Semi-Final 1: P01 gegen P04 an Board 1, Semi-Final 2: P02 gegen P03 an Board 2.
        var g1 = await StartAtBoard(s, 0);
        Assert.Equal("Semi-Final", g1.Ko!.RoundName);
        Assert.Equal([s.PlayersByRank[0], s.PlayersByRank[3]], g1.Entries.Select(e => e.PlayerId));
        await Throw(s, 0, s.PlayersByRank[0], 20);
        await Throw(s, 0, s.PlayersByRank[3], 90);
        var g2 = await StartAtBoard(s, 1);
        await Throw(s, 1, g2.Entries.First().PlayerId, 100);
        await Throw(s, 1, g2.Entries.Last().PlayerId, 10);

        var state = await State(s);
        var final = state.Rounds[1].Games.Single(g => !g.IsThirdPlace);
        var third = state.Rounds[1].Games.Single(g => g.IsThirdPlace);
        Assert.Equal([s.PlayersByRank[3], s.PlayersByRank[1]], final.Slots.Select(x => x.PlayerId!.Value));
        Assert.Equal([s.PlayersByRank[0], s.PlayersByRank[2]], third.Slots.Select(x => x.PlayerId!.Value));
        Assert.Equal("3rd Place", third.Label);
    }

    [Fact]
    public async Task Best_of_3_braucht_zwei_Saetze_und_wechselt_den_Anwurf()
    {
        var s = await SeedAsync(2, 1);
        await SetupKo(s, finalPlayers: 2, games: 1, advance: 1, bestOf: 3);
        await Regie().PostAsJsonAsync($"/api/events/{s.EventId}/ko/rounds/1/release", new { heat = (int?)null });
        var (a, b) = (s.PlayersByRank[0], s.PlayersByRank[1]);

        var leg1 = await StartAtBoard(s, 0);
        Assert.Equal(a, leg1.Entries.First().PlayerId);
        await Throw(s, 0, a, 60); await Throw(s, 0, b, 30);
        await Close(s, 0);

        var leg2 = await StartAtBoard(s, 0);
        Assert.Equal(2, leg2.LegNumber);
        Assert.Equal(b, leg2.Entries.First().PlayerId);
        await Throw(s, 0, b, 10); await Throw(s, 0, a, 99);

        var ko = (await State(s)).Rounds[0].Games.Single();
        Assert.True(ko.Decided);
        Assert.Equal(a, ko.Result[0]);
    }

    [Fact]
    public async Task Shootout_am_Tablet_entscheidet_das_KO_Spiel()
    {
        var s = await SeedAsync(2, 1);
        await SetupKo(s, finalPlayers: 2, games: 1, advance: 1);
        await Regie().PostAsJsonAsync($"/api/events/{s.EventId}/ko/rounds/1/release", new { heat = (int?)null });
        var (a, b) = (s.PlayersByRank[0], s.PlayersByRank[1]);

        await StartAtBoard(s, 0);
        await Throw(s, 0, a, 50);
        var tied = await Throw(s, 0, b, 50);
        Assert.Equal(GameStatus.InProgress, tied.Status);
        Assert.Equal(1, tied.ShootoutNumber);
        await Throw(s, 0, a, 41);
        var done = await Throw(s, 0, b, 60);

        Assert.Equal(GameStatus.Finished, done.Status);
        Assert.Equal([60], done.Entries.Single(e => e.PlayerId == b).ShootoutScores);
        Assert.Equal(b, (await State(s)).Rounds[0].Games.Single().Result[0]);
    }

    [Fact]
    public async Task Tauschen_und_Ersetzen_mit_Vermerk_gesperrt_sobald_gestartet()
    {
        var s = await SeedAsync(6, 2);
        var state = await SetupKo(s, finalPlayers: 4, games: 2, advance: 1);
        var g1 = state.Rounds[0].Games[0];
        var g2 = state.Rounds[0].Games[1];

        var swap = await Regie().PostAsJsonAsync($"/api/events/{s.EventId}/ko/games/{g1.Id}/swap",
            new { playerId = g1.Slots[1].PlayerId, otherGameId = g2.Id, otherPlayerId = g2.Slots[0].PlayerId });
        Assert.True(swap.IsSuccessStatusCode, await swap.Content.ReadAsStringAsync());

        var subs = (await Regie().GetFromJsonAsync<List<KoSubstituteDto>>($"/api/events/{s.EventId}/ko/substitutes", Json))!;
        Assert.Equal(s.PlayersByRank[4], subs[0].PlayerId);
        Assert.True(subs[0].Suggested);
        Assert.Equal(5, subs[0].Rank);

        var replace = await Regie().PostAsJsonAsync($"/api/events/{s.EventId}/ko/games/{g1.Id}/replace",
            new { playerId = g1.Slots[0].PlayerId, newPlayerId = subs[0].PlayerId });
        Assert.True(replace.IsSuccessStatusCode);

        var after = (await State(s)).Rounds[0];
        Assert.Equal(["ersetzt", "getauscht"], after.Games[0].Slots.Select(x => x.Mark!));
        Assert.Equal("getauscht", after.Games[1].Slots[0].Mark);

        await Regie().PostAsJsonAsync($"/api/events/{s.EventId}/ko/rounds/1/release", new { heat = (int?)null });
        await StartAtBoard(s, 0);
        var locked = await Regie().PostAsJsonAsync($"/api/events/{s.EventId}/ko/games/{g1.Id}/replace",
            new { playerId = after.Games[0].Slots[0].PlayerId, newPlayerId = s.PlayersByRank[5] });
        Assert.Equal(HttpStatusCode.Conflict, locked.StatusCode);
    }

    [Fact]
    public async Task Freigabe_erst_nach_Vorrunde_beenden()
    {
        var s = await SeedAsync(2, 1);
        await SetupKo(s, finalPlayers: 2, games: 1, advance: 1);
        await InDb(async db =>
        {
            var t = await db.Tournaments.FindAsync(s.TournamentId);
            t!.SetStatus(TournamentStatus.Running);
            await db.SaveChangesAsync();
        });
        var early = await Regie().PostAsJsonAsync($"/api/events/{s.EventId}/ko/rounds/1/release", new { heat = (int?)null });
        Assert.Equal(HttpStatusCode.Conflict, early.StatusCode);
    }

    private async Task InDb(Func<DartsDbContext, Task> work)
    {
        using var scope = app.Services.CreateScope();
        await work(scope.ServiceProvider.GetRequiredService<DartsDbContext>());
    }
}
