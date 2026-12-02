using System.Security.Cryptography;
using LetsPlayDarts.Domain.Entities;
using LetsPlayDarts.Domain.Enums;
using LetsPlayDarts.Domain.ValueObjects;
using LetsPlayDarts.Infrastructure;
using Microsoft.AspNetCore.Hosting;
using Microsoft.AspNetCore.Mvc.Testing;
using Microsoft.Extensions.DependencyInjection;

namespace LetsPlayDarts.Tests;

/// <summary>
/// Startet die echte App gegen eine eigene, frische SQLite-Datei pro
/// Testklasse (Migrationen laufen wie im Betrieb beim Start).
/// </summary>
public sealed class TestApp : WebApplicationFactory<Program>
{
    private readonly string _dbPath = Path.Combine(Path.GetTempPath(), $"lpd-test-{Guid.NewGuid():N}.db");
    private readonly byte[] _signingKey = RandomNumberGenerator.GetBytes(48);

    /// <summary>Gültiges Anmelde-Token der Turnierleitung für Tests.</summary>
    public string CreateToken()
    {
        var key = new Microsoft.IdentityModel.Tokens.SymmetricSecurityKey(_signingKey);
        var token = new System.IdentityModel.Tokens.Jwt.JwtSecurityToken(
            claims: [new System.Security.Claims.Claim(System.Security.Claims.ClaimTypes.Name, "test")],
            expires: DateTime.UtcNow.AddHours(1),
            signingCredentials: new Microsoft.IdentityModel.Tokens.SigningCredentials(key, Microsoft.IdentityModel.Tokens.SecurityAlgorithms.HmacSha256));
        return new System.IdentityModel.Tokens.Jwt.JwtSecurityTokenHandler().WriteToken(token);
    }

    protected override void ConfigureWebHost(IWebHostBuilder builder)
    {
        builder.UseEnvironment("Testing");
        builder.UseSetting("ConnectionStrings:DartsDb", $"Data Source={_dbPath}");
        builder.UseSetting("Auth:Username", "test");
        builder.UseSetting("Auth:PasswordHash", "1.AAAA.AAAA");
        builder.UseSetting("Auth:JwtSigningKey", Convert.ToBase64String(_signingKey));
        builder.UseSetting("Storage:UploadRoot", Path.Combine(Path.GetTempPath(), $"lpd-test-uploads-{Guid.NewGuid():N}"));
    }

    /// <summary>Legt Event, Board, Spieler, Turnier, gekoppeltes Tablet und ein laufendes Highscore-Spiel an.</summary>
    public async Task<Fixture> SeedGameAsync(int playerCount = 2, int rounds = 3, GameKind kind = GameKind.Qualification)
    {
        // Ensures the host (and its startup migration) has run.
        _ = Server;
        using var scope = Services.CreateScope();
        var db = scope.ServiceProvider.GetRequiredService<DartsDbContext>();

        var ev = new Event("Test-Event", "Kunde", DateTime.UtcNow.Date, "Halle");
        var board = new Board(1);
        ev.AddBoard(board);
        var players = Enumerable.Range(1, playerCount).Select(i => new Player($"Spieler{i}", "Test")).ToList();
        foreach (var p in players) ev.AddPlayer(p);
        var tournament = new Tournament(new GameSettings(GameMode.Highscore, rounds: rounds), new GameSettings(GameMode.Highscore, rounds: rounds));
        ev.AddTournament(tournament);
        db.Events.Add(ev);

        var tabletId = Guid.NewGuid();
        db.Devices.Add(new Device(tabletId, ev.Id, DeviceType.Tablet, board.Id));

        Guid? matchId = null, groupId = null;
        if (kind == GameKind.Knockout)
        {
            var match = new KnockoutMatch(tournament.Id, round: 1, position: 0, bestOfLegs: 1, players[0].Id, players[1].Id);
            db.KnockoutMatches.Add(match);
            matchId = match.Id;
        }
        else if (kind == GameKind.Group)
        {
            var group = new GroupRound(tournament.Id, round: 1, position: 0, advanceCount: 1, players.Select(p => p.Id));
            db.GroupRounds.Add(group);
            groupId = group.Id;
        }

        var game = new Game(tournament.Id, board.Id, GameMode.Highscore, rounds, null, players.Select(p => p.Id), matchId, groupId);
        db.Games.Add(game);
        await db.SaveChangesAsync();

        return new Fixture(ev.Id, board.Id, tabletId, game.Id, players.Select(p => p.Id).ToList(), tournament.Id, matchId, groupId);
    }

    protected override void Dispose(bool disposing)
    {
        base.Dispose(disposing);
        foreach (var suffix in new[] { "", "-shm", "-wal" })
        {
            try { File.Delete(_dbPath + suffix); } catch (IOException) { }
        }
    }
}

public enum GameKind { Qualification, Knockout, Group }

public record Fixture(Guid EventId, Guid BoardId, Guid TabletId, Guid GameId, List<Guid> PlayerIds, Guid TournamentId, Guid? MatchId = null, Guid? GroupId = null)
{
    public string TurnsUrl => $"/api/events/{EventId}/devices/{TabletId}/turns";
    public string DeviceUrl => $"/api/events/{EventId}/devices/{TabletId}";
}
