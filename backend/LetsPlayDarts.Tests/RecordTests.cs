using System.Net.Http.Json;
using System.Text.Json;
using LetsPlayDarts.Api.Endpoints;
using LetsPlayDarts.Domain.Entities;
using LetsPlayDarts.Domain.Enums;
using LetsPlayDarts.Domain.ValueObjects;
using LetsPlayDarts.Infrastructure;
using Microsoft.EntityFrameworkCore;
using Microsoft.Extensions.DependencyInjection;

namespace LetsPlayDarts.Tests;

/// <summary>P2-22: Rekorde – höchster Wurf ab 90, jede 180, höchstes Ergebnis erst nach Boards × 2 Spielen.</summary>
public class RecordTests(TestApp app) : IClassFixture<TestApp>
{
    private async Task<(Guid EventId, Guid TournamentId, Guid BoardId, List<Guid> Players)> SeedAsync(int boards = 1)
    {
        _ = app.Server;
        using var scope = app.Services.CreateScope();
        var db = scope.ServiceProvider.GetRequiredService<DartsDbContext>();
        var ev = new Event("Rekord-Test", "Kunde", DateTime.UtcNow.Date, "Halle");
        var boardList = Enumerable.Range(1, boards).Select(n => new Board(n)).ToList();
        foreach (var b in boardList) ev.AddBoard(b);
        var players = Enumerable.Range(1, 3).Select(i => new Player($"R{i}", "Test")).ToList();
        foreach (var p in players) ev.AddPlayer(p);
        var t = new Tournament(new GameSettings(GameMode.Highscore, rounds: 1), new GameSettings(GameMode.Highscore, rounds: 1));
        ev.AddTournament(t);
        db.Events.Add(ev);
        await db.SaveChangesAsync();
        return (ev.Id, t.Id, boardList[0].Id, players.Select(p => p.Id).ToList());
    }

    /// <summary>Spielt einen Wurf in einem neuen Ein-Spieler-Spiel und liefert die erkannten Rekorde.</summary>
    private async Task<List<RecordDto>> Play((Guid EventId, Guid TournamentId, Guid BoardId, List<Guid> Players) s, Guid player, int score)
    {
        using var scope = app.Services.CreateScope();
        var db = scope.ServiceProvider.GetRequiredService<DartsDbContext>();
        var game = new Game(s.TournamentId, s.BoardId, GameMode.Highscore, 1, null, [player]);
        db.Games.Add(game);
        game.RecordTurn(player, score);
        await db.SaveChangesAsync();
        var (_, records) = await RecordEndpoints.DetectAsync(db, game, player, score, wasFinished: false, isShootout: false);
        return records;
    }

    [Fact]
    public async Task Hoechster_Wurf_ab_90_nur_wenn_uebertroffen_und_jede_180()
    {
        var s = await SeedAsync(boards: 5);
        Assert.Empty(await Play(s, s.Players[0], 85));
        Assert.Equal(["throw"], (await Play(s, s.Players[0], 95)).Select(r => r.Kind));
        Assert.Empty(await Play(s, s.Players[1], 95)); // eingestellt, nicht übertroffen
        Assert.Equal(["throw"], (await Play(s, s.Players[1], 140)).Select(r => r.Kind));
        Assert.Equal(["180"], (await Play(s, s.Players[2], 180)).Select(r => r.Kind));
        Assert.Equal(["180"], (await Play(s, s.Players[0], 180)).Select(r => r.Kind));
    }

    [Fact]
    public async Task Hoechstes_Ergebnis_erst_nach_Boards_mal_zwei_Spielen()
    {
        var s = await SeedAsync(boards: 1);
        // 1 Board → ab dem 3. Spiel (2 andere schon fertig) zählt ein höchstes Ergebnis.
        Assert.DoesNotContain("game", (await Play(s, s.Players[0], 50)).Select(r => r.Kind));
        Assert.DoesNotContain("game", (await Play(s, s.Players[1], 60)).Select(r => r.Kind));
        Assert.Contains("game", (await Play(s, s.Players[2], 70)).Select(r => r.Kind));
        Assert.DoesNotContain("game", (await Play(s, s.Players[0], 70)).Select(r => r.Kind));

        var records = await app.CreateClient().GetFromJsonAsync<JsonElement>($"/api/events/{s.EventId}/records");
        Assert.Equal(70, records.GetProperty("highestGame").GetProperty("score").GetInt32());
    }
}
