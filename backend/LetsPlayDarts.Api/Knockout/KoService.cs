using LetsPlayDarts.Api.Endpoints;
using LetsPlayDarts.Api.Realtime;
using LetsPlayDarts.Domain.Entities;
using LetsPlayDarts.Domain.Enums;
using LetsPlayDarts.Infrastructure;
using Microsoft.AspNetCore.SignalR;
using Microsoft.EntityFrameworkCore;

namespace LetsPlayDarts.Api.Knockout;

/// <summary>
/// Paket 5: Baum anlegen und ändern, Ergebnisse weitertragen, Daten für
/// Turnierleitung, Tablet und Leinwand. Ein Turnier hat höchstens einen
/// K.O.-Baum.
/// </summary>
public static class KoService
{
    public const string UpdatedMessage = "koUpdated";

    // ------------------------------------------------------------------
    // Anlegen
    // ------------------------------------------------------------------

    /// <summary>
    /// Legt den kompletten Baum bis zum Finale an (P5-01 bis P5-05). Vorher
    /// vorhandene Runden werden ersetzt – nur solange nichts freigegeben ist.
    /// </summary>
    public static async Task CreateAsync(DartsDbContext db, Tournament tournament, int finalPlayers, KoRoundConfig first, int bestOf, int rounds, bool thirdPlace)
    {
        await EnsureNothingReleasedAsync(db, tournament.Id, 1);

        var ranking = await TournamentEndpoints.GetLeaderboardEntriesAsync(tournament.Id, tournament.QualificationBestOf, db);
        if (finalPlayers < 2)
            throw new ArgumentException("Mindestens 2 Finalspieler.");
        if (ranking.Count < finalPlayers)
            throw new ArgumentException($"Erst {ranking.Count} Spieler haben ein beendetes Vorrunden-Spiel – für {finalPlayers} Finalspieler reicht das nicht.");

        var configs = new List<KoRoundConfig> { first };
        KoPlanner.Validate(finalPlayers, first);
        configs.AddRange(KoPlanner.DefaultFollowing(first.GameCount * first.AdvancePerGame, bestOf, rounds));

        await RemoveRoundsFromAsync(db, tournament.Id, 1);

        var seeds = ranking.Take(finalPlayers).Select((e, i) => (e.PlayerId, Rank: i + 1)).ToList();
        var boards = await BoardsByNumberAsync(db, tournament.Id);
        await BuildRoundsAsync(db, tournament.Id, 1, finalPlayers, configs, seeds, thirdPlace, boards);
        await db.SaveChangesAsync();
    }

    /// <summary>
    /// Ändert eine Runde (Spiele, weiter, Best of, Runden) und baut sie samt
    /// allen folgenden neu auf. Nur solange in diesen Runden nichts
    /// freigegeben ist. Runde 1 wird dabei neu gesetzt.
    /// </summary>
    public static async Task ReconfigureAsync(DartsDbContext db, Tournament tournament, int roundNumber, KoRoundConfig cfg)
    {
        var rounds = await db.KoRounds.Where(r => r.TournamentId == tournament.Id).OrderBy(r => r.Number).ToListAsync();
        var round = rounds.FirstOrDefault(r => r.Number == roundNumber) ?? throw new KeyNotFoundException("Runde nicht gefunden.");
        await EnsureNothingReleasedAsync(db, tournament.Id, roundNumber);

        var games = await db.KoGames.Where(g => g.TournamentId == tournament.Id).ToListAsync();
        var thirdPlace = games.Any(g => g.IsThirdPlace);

        int players;
        List<(Guid PlayerId, int Rank)>? seeds = null;
        if (roundNumber == 1)
        {
            // Runde 1 neu setzen – mit den Spielern, die jetzt in Runde 1 stehen
            // (inkl. Ersetzungen), nach ihrem Vorrunden-Platz.
            seeds = games.Where(g => g.RoundNumber == 1)
                .SelectMany(g => g.Slots)
                .Where(s => s.PlayerId is not null)
                .OrderBy(s => s.SeedRank ?? int.MaxValue)
                .Select(s => (s.PlayerId!.Value, s.SeedRank ?? int.MaxValue))
                .ToList();
            players = seeds.Count;
            seeds = seeds.Select((s, i) => (s.Item1, s.Item2 == int.MaxValue ? i + 1 : s.Item2)).ToList();
        }
        else
        {
            var prev = rounds.First(r => r.Number == roundNumber - 1);
            players = prev.GameCount * prev.AdvancePerGame;
        }

        KoPlanner.Validate(players, cfg);
        var configs = new List<KoRoundConfig> { cfg };
        configs.AddRange(KoPlanner.DefaultFollowing(cfg.GameCount * cfg.AdvancePerGame, cfg.BestOf, cfg.Rounds));

        var names = rounds.Where(r => r.Number > roundNumber).ToDictionary(r => r.Number, r => r.CustomName);
        var ownName = round.CustomName;
        await RemoveRoundsFromAsync(db, tournament.Id, roundNumber);
        var boards = await BoardsByNumberAsync(db, tournament.Id);
        await BuildRoundsAsync(db, tournament.Id, roundNumber, players, configs, seeds, thirdPlace, boards);

        // Eigene Namen bleiben erhalten (Runde selbst; folgende nur, wenn die Rundenzahl gleich bleibt).
        var created = db.KoRounds.Local.Where(r => r.TournamentId == tournament.Id && r.Number >= roundNumber).ToList();
        created.FirstOrDefault(r => r.Number == roundNumber)?.Rename(ownName);
        foreach (var r in created.Where(r => r.Number > roundNumber))
            r.Rename(names.GetValueOrDefault(r.Number));

        await db.SaveChangesAsync();
        await PropagateAllAsync(db, tournament.Id);
        await db.SaveChangesAsync();
    }

    private static async Task BuildRoundsAsync(
        DartsDbContext db, Guid tournamentId, int startNumber, int players, List<KoRoundConfig> configs,
        List<(Guid PlayerId, int Rank)>? seeds, bool thirdPlace, IReadOnlyList<Board> boards)
    {
        KoRoundConfig? prevCfg = null;
        if (startNumber > 1)
        {
            var prev = await db.KoRounds.FirstAsync(r => r.TournamentId == tournamentId && r.Number == startNumber - 1);
            prevCfg = new(prev.GameCount, prev.AdvancePerGame, prev.BestOf, prev.Rounds);
        }

        var lastNumber = startNumber + configs.Count - 1;
        for (var i = 0; i < configs.Count; i++)
        {
            var number = startNumber + i;
            var cfg = configs[i];
            db.KoRounds.Add(new KoRound(tournamentId, number, cfg.GameCount, cfg.AdvancePerGame, cfg.BestOf, cfg.Rounds));

            List<List<KoSlot>> slotsPerGame;
            if (number == 1)
            {
                slotsPerGame = KoPlanner.SeedFirstRound(players, cfg.GameCount)
                    .Select(game => game.Select(seed => KoSlot.Seeded(seeds![seed - 1].PlayerId, seeds[seed - 1].Rank)).ToList())
                    .ToList();
            }
            else
            {
                slotsPerGame = KoPlanner.FollowingSources(prevCfg!.GameCount, prevCfg.AdvancePerGame, cfg)
                    .Select(game => game.Select(src => KoSlot.From(number - 1, src.Position, src.Place)).ToList())
                    .ToList();
            }

            var games = slotsPerGame.Select((slots, pos) => new KoGame(tournamentId, number, pos, false, slots)).ToList();

            // Spiel um Platz 3: nur wenn das Finale 1 gegen 1 ist und davor zwei 1-gegen-1-Spiele waren.
            KoGame? third = null;
            if (thirdPlace && number == lastNumber && number > 1 && cfg.GameCount == 1 && players == 2
                && prevCfg is { GameCount: 2, AdvancePerGame: 1 } && prevCfg.GameCount * 2 == 4)
            {
                third = new KoGame(tournamentId, number, 1, true, [KoSlot.From(number - 1, 0, 2), KoSlot.From(number - 1, 1, 2)]);
            }

            PlanBoards(games, third, boards);
            db.KoGames.AddRange(games);
            if (third is not null) db.KoGames.Add(third);

            prevCfg = cfg;
            players = cfg.GameCount * cfg.AdvancePerGame;
        }
    }

    /// <summary>Durchgänge und Boards vorschlagen (P5-02, P5-05): mittig, Finale am mittleren Board.</summary>
    private static void PlanBoards(List<KoGame> games, KoGame? third, IReadOnlyList<Board> boards)
    {
        if (third is not null)
        {
            // Platz 3 und Finale nacheinander am mittleren Board.
            var middle = KoPlanner.MiddleBoard(boards);
            third.Plan(middle?.Id, 1);
            games[0].Plan(middle?.Id, 2);
            return;
        }

        var index = 0;
        var heat = 1;
        foreach (var size in KoPlanner.HeatSizes(games.Count, boards.Count))
        {
            List<Board?> chosen = games.Count == 1
                ? [KoPlanner.MiddleBoard(boards)]
                : KoPlanner.MiddleBoards(boards, size).Select(b => (Board?)b).ToList();
            for (var j = 0; j < size; j++)
                games[index++].Plan(chosen.Count > j ? chosen[j]?.Id : null, heat);
            heat++;
        }
    }

    private static async Task EnsureNothingReleasedAsync(DartsDbContext db, Guid tournamentId, int fromRound)
    {
        if (await db.KoGames.AnyAsync(g => g.TournamentId == tournamentId && g.RoundNumber >= fromRound && g.Released))
            throw new InvalidOperationException("In dieser oder einer späteren Runde ist schon etwas freigegeben – dann lässt sie sich nicht mehr neu aufbauen.");
    }

    private static async Task RemoveRoundsFromAsync(DartsDbContext db, Guid tournamentId, int fromRound)
    {
        db.KoGames.RemoveRange(await db.KoGames.Where(g => g.TournamentId == tournamentId && g.RoundNumber >= fromRound).ToListAsync());
        db.KoRounds.RemoveRange(await db.KoRounds.Where(r => r.TournamentId == tournamentId && r.Number >= fromRound).ToListAsync());
        await db.SaveChangesAsync();
    }

    public static async Task<List<Board>> BoardsByNumberAsync(DartsDbContext db, Guid tournamentId)
    {
        var eventId = await EventIdOfAsync(db, tournamentId);
        return await db.Boards.Where(b => EF.Property<Guid>(b, "EventId") == eventId).OrderBy(b => b.Number).ToListAsync();
    }

    public static async Task<Guid> EventIdOfAsync(DartsDbContext db, Guid tournamentId) =>
        await db.Tournaments.Where(t => t.Id == tournamentId).Select(t => EF.Property<Guid>(t, "EventId")).FirstAsync();

    // ------------------------------------------------------------------
    // Spielstand → Ergebnis → nächste Runde
    // ------------------------------------------------------------------

    public static bool IsBestOfMatch(KoGame game, KoRound round) =>
        game.Slots.Count == 2 && round.BestOf > 1 && (game.IsThirdPlace || round.AdvancePerGame == 1);

    public static int AdvanceOf(KoGame game, KoRound round) => game.IsThirdPlace ? 1 : round.AdvancePerGame;

    /// <summary>
    /// Nach jeder Änderung an einem Satz: Ergebnis neu bestimmen und in die
    /// nächste Runde tragen (P5-07: „trägt die Weitergekommenen ein“).
    /// </summary>
    public static async Task ApplyGameAsync(DartsDbContext db, IHubContext<GameHub> hub, Guid koGameId)
    {
        var game = await db.KoGames.FirstOrDefaultAsync(g => g.Id == koGameId);
        if (game is null) return;
        var round = await db.KoRounds.FirstAsync(r => r.TournamentId == game.TournamentId && r.Number == game.RoundNumber);
        var legs = await db.Games.Where(g => g.KoGameId == koGameId).OrderBy(g => g.LegNumber).ToListAsync();

        var result = ComputeResult(game, round, legs);
        if (!result.SequenceEqual(game.ResultPlayerIds))
        {
            game.SetResult(result);
            await db.SaveChangesAsync();
            await PropagateAllAsync(db, game.TournamentId);
            await db.SaveChangesAsync();
        }
        await NotifyAsync(db, hub, game.TournamentId);
    }

    /// <summary>Endstand oder leer, solange nicht entschieden.</summary>
    public static List<Guid> ComputeResult(KoGame game, KoRound round, List<Game> legs)
    {
        if (IsBestOfMatch(game, round))
        {
            var toWin = round.BestOf / 2 + 1;
            var wins = LegWins(legs);
            var winner = wins.FirstOrDefault(w => w.Value >= toWin).Key;
            if (winner == Guid.Empty) return [];
            return [winner, .. game.PlayerIds.Where(p => p != winner)];
        }

        var leg = legs.LastOrDefault();
        if (leg is null || leg.Status != GameStatus.Finished) return [];
        return OrderWithSeedTiebreak(game, leg);
    }

    public static Dictionary<Guid, int> LegWins(IEnumerable<Game> legs)
    {
        var wins = new Dictionary<Guid, int>();
        foreach (var leg in legs.Where(l => l.Status == GameStatus.Finished))
        {
            var w = leg.GetStandings()[0].PlayerId;
            wins[w] = wins.GetValueOrDefault(w) + 1;
        }
        return wins;
    }

    /// <summary>
    /// Platzreihenfolge eines beendeten Spiels: Punkte, dann Shootouts; wo es
    /// nicht entscheidend war, der bessere Vorrunden-Platz (E-47).
    /// </summary>
    public static List<Guid> OrderWithSeedTiebreak(KoGame game, Game leg)
    {
        var seed = game.Slots.Where(s => s.PlayerId is not null).ToDictionary(s => s.PlayerId!.Value, s => s.SeedRank ?? int.MaxValue);
        var standings = leg.GetStandings();
        string Key(GameEntry e) => $"{e.Total:D6}|{string.Join(",", e.ShootoutScores.Select(x => x.ToString("D3")))}";
        return standings
            .Select((e, i) => (e, i))
            .GroupBy(x => Key(x.e))
            .OrderBy(g => g.Min(x => x.i))
            .SelectMany(g => g.OrderBy(x => seed.GetValueOrDefault(x.e.PlayerId, int.MaxValue)).Select(x => x.e.PlayerId))
            .ToList();
    }

    /// <summary>
    /// Trägt alle entschiedenen Ergebnisse in die Plätze der Folgerunden ein.
    /// Nicht angefasst werden Spiele, die schon laufen, und Plätze, die von
    /// Hand geändert wurden.
    /// </summary>
    public static async Task PropagateAllAsync(DartsDbContext db, Guid tournamentId)
    {
        var games = await db.KoGames.Where(g => g.TournamentId == tournamentId).ToListAsync();
        var started = (await db.Games.Where(g => g.KoGameId != null && g.TournamentId == tournamentId).Select(g => g.KoGameId!.Value).ToListAsync()).ToHashSet();

        foreach (var target in games.OrderBy(g => g.RoundNumber))
        {
            if (started.Contains(target.Id)) continue;
            var changed = false;
            foreach (var slot in target.Slots.Where(s => s.SourceRound is not null && s.Mark is null))
            {
                var source = games.FirstOrDefault(g => g.RoundNumber == slot.SourceRound && g.Position == slot.SourcePosition && !g.IsThirdPlace);
                Guid? player = source is not null && source.ResultPlayerIds.Count >= slot.SourcePlace
                    ? source.ResultPlayerIds[slot.SourcePlace!.Value - 1]
                    : null;
                if (slot.PlayerId == player) continue;
                var rank = player is null ? null : source!.Slots.FirstOrDefault(s => s.PlayerId == player)?.SeedRank;
                slot.Fill(player, rank);
                changed = true;
            }
            if (changed) target.TouchIfReleased();
        }
    }

    public static async Task NotifyAsync(DartsDbContext db, IHubContext<GameHub> hub, Guid tournamentId)
    {
        var eventId = await EventIdOfAsync(db, tournamentId);
        await hub.Clients.Group(GameHub.EventGroupName(eventId)).SendAsync(UpdatedMessage);
        await hub.Clients.Group(GameHub.LeinwandGroupName(eventId)).SendAsync(UpdatedMessage);
    }

    // ------------------------------------------------------------------
    // Satz starten (Tablet, P5-08)
    // ------------------------------------------------------------------

    /// <summary>Was das Tablet an diesem Board als Nächstes spielen soll (freigegeben, nicht entschieden).</summary>
    public static async Task<KoGame?> NextForBoardAsync(DartsDbContext db, Guid boardId)
    {
        var candidates = await db.KoGames.Where(g => g.BoardId == boardId && g.Released).ToListAsync();
        return candidates
            .Where(g => !g.IsDecided)
            .OrderBy(g => g.RoundNumber).ThenBy(g => g.Heat).ThenBy(g => g.IsThirdPlace ? 0 : 1).ThenBy(g => g.Position)
            .FirstOrDefault();
    }

    public static async Task<Game> StartLegAsync(DartsDbContext db, KoGame koGame, Tournament tournament)
    {
        var round = await db.KoRounds.FirstAsync(r => r.TournamentId == koGame.TournamentId && r.Number == koGame.RoundNumber);
        var legs = await db.Games.Where(g => g.KoGameId == koGame.Id).ToListAsync();
        if (legs.Any(l => l.Status == GameStatus.InProgress))
            throw new InvalidOperationException("Dieses Spiel läuft bereits.");
        if (koGame.IsDecided)
            throw new InvalidOperationException("Dieses Spiel ist schon entschieden.");
        if (!koGame.Released || !koGame.IsComplete || koGame.BoardId is null)
            throw new InvalidOperationException("Dieses Spiel ist noch nicht freigegeben.");

        var legNumber = legs.Count + 1;
        var players = koGame.PlayerIds.ToList();
        // Bei Best of fängt in jedem Satz ein anderer an.
        var shift = (legNumber - 1) % players.Count;
        players = [.. players.Skip(shift), .. players.Take(shift)];

        var settings = tournament.FinalSettings;
        var decisive = IsBestOfMatch(koGame, round) ? 1 : AdvanceOf(koGame, round);
        var game = settings.Mode == GameMode.X01
            ? new Game(tournament.Id, koGame.BoardId.Value, GameMode.X01, null, settings.StartScore, players, koGame.Id, legNumber, decisive)
            : new Game(tournament.Id, koGame.BoardId.Value, GameMode.Highscore, round.Rounds, null, players, koGame.Id, legNumber, decisive);
        return game;
    }

    // ------------------------------------------------------------------
    // Daten für die Anzeige
    // ------------------------------------------------------------------

    public static async Task<KoStateDto> StateAsync(DartsDbContext db, Tournament tournament, bool withLegs)
    {
        var rounds = await db.KoRounds.Where(r => r.TournamentId == tournament.Id).OrderBy(r => r.Number).ToListAsync();
        var games = await db.KoGames.Where(g => g.TournamentId == tournament.Id).ToListAsync();
        var legs = await db.Games.Where(g => g.TournamentId == tournament.Id && g.KoGameId != null).ToListAsync();
        var boards = await BoardsByNumberAsync(db, tournament.Id);
        var boardNumbers = boards.ToDictionary(b => b.Id, b => b.Number);
        var playerIds = games.SelectMany(g => g.PlayerIds).Distinct().ToList();
        var names = await db.Players.Where(p => playerIds.Contains(p.Id)).ToDictionaryAsync(p => p.Id, p => p.DisplayName);

        var roundDtos = new List<KoRoundDto>();
        foreach (var round in rounds)
        {
            var inRound = games.Where(g => g.RoundNumber == round.Number).OrderBy(g => g.IsThirdPlace).ThenBy(g => g.Position).ToList();
            var players = inRound.Where(g => !g.IsThirdPlace).Sum(g => g.Slots.Count);
            var auto = KoPlanner.AutoName(players, round.Number == rounds.Count);
            var gameDtos = new List<KoGameDto>();
            foreach (var g in inRound)
            {
                var gameLegs = legs.Where(l => l.KoGameId == g.Id).OrderBy(l => l.LegNumber).ToList();
                var current = gameLegs.LastOrDefault();
                gameDtos.Add(new KoGameDto(
                    g.Id,
                    g.RoundNumber,
                    g.Position,
                    // Das Finale ist ein einzelnes Spiel – heißt „Final“, nicht „Spiel 1“.
                    g.IsThirdPlace ? KoPlanner.ThirdPlaceName : round.Number == rounds.Count ? "Final" : $"Spiel {g.Position + 1}",
                    g.IsThirdPlace,
                    g.Heat,
                    g.BoardId,
                    g.BoardId is { } b ? boardNumbers.GetValueOrDefault(b) : null,
                    g.Released,
                    gameLegs.Count > 0,
                    g.IsDecided,
                    g.ShowOnLeinwand,
                    IsBestOfMatch(g, round) ? round.BestOf : 1,
                    AdvanceOf(g, round),
                    g.Slots.OrderBy(s => s.Index).Select(s => new KoSlotDto(
                        s.Index,
                        s.PlayerId,
                        s.PlayerId is { } p ? names.GetValueOrDefault(p, "?") : null,
                        s.SeedRank,
                        s.PlayerId is null ? Placeholder(s, rounds) : null,
                        s.Mark)).ToList(),
                    g.ResultPlayerIds.ToList(),
                    LegWins(gameLegs).Select(w => new KoLegWinDto(w.Key, w.Value)).ToList(),
                    withLegs && current is not null ? await GameEndpoints.ToDtoAsync(current, db) : null,
                    UtcTime.Of(g.ChangedAfterReleaseAt)));
            }

            var heats = inRound.GroupBy(g => g.Heat).OrderBy(h => h.Key)
                .Select(h => new KoHeatDto(h.Key, h.All(g => g.Released), h.All(g => g.IsComplete && g.BoardId is not null), h.Count()))
                .ToList();
            var locked = inRound.Any(g => g.Released) || games.Any(g => g.RoundNumber > round.Number && g.Released);
            roundDtos.Add(new KoRoundDto(round.Number, round.CustomName ?? auto, auto, round.CustomName, round.GameCount, round.AdvancePerGame,
                round.BestOf, round.Rounds, players, heats, gameDtos, locked));
        }

        return new KoStateDto(
            tournament.Id,
            tournament.FinalHasStarted,
            rounds.Count > 0,
            tournament.FinalPlaces,
            tournament.FinalSettings.Rounds ?? 5,
            boards.Count,
            roundDtos);
    }

    private static string Placeholder(KoSlot slot, List<KoRound> rounds)
    {
        if (slot.SourceRound is not { } r) return "offen";
        var label = $"Spiel {slot.SourcePosition + 1}";
        var advance = rounds.FirstOrDefault(x => x.Number == r)?.AdvancePerGame ?? 0;
        return slot.SourcePlace switch
        {
            1 when advance == 1 => $"Sieger {label}",
            2 when advance == 1 => $"Verlierer {label}",
            _ => $"{slot.SourcePlace}. {label}",
        };
    }

    /// <summary>K.O.-Angaben für ein Spiel (Tablet, Leinwand): Runde, Spiel, Satz und Satzstand.</summary>
    public static async Task<GameKoInfoDto?> InfoAsync(DartsDbContext db, Game game)
    {
        if (game.KoGameId is not { } id) return null;
        var ko = await db.KoGames.FirstOrDefaultAsync(g => g.Id == id);
        if (ko is null) return null;
        var rounds = await db.KoRounds.Where(r => r.TournamentId == ko.TournamentId).OrderBy(r => r.Number).ToListAsync();
        var round = rounds.First(r => r.Number == ko.RoundNumber);
        var playersInRound = await db.KoGames.Where(g => g.TournamentId == ko.TournamentId && g.RoundNumber == ko.RoundNumber && !g.IsThirdPlace).ToListAsync();
        var auto = KoPlanner.AutoName(playersInRound.Sum(g => g.Slots.Count), round.Number == rounds.Count);
        var legs = await db.Games.Where(g => g.KoGameId == id).ToListAsync();
        var roundName = ko.IsThirdPlace ? KoPlanner.ThirdPlaceName : round.CustomName ?? auto;
        return new GameKoInfoDto(
            ko.Id,
            roundName,
            ko.IsThirdPlace || round.Number == rounds.Count ? null : $"Spiel {ko.Position + 1}",
            !ko.IsThirdPlace && round.Number == rounds.Count,
            IsBestOfMatch(ko, round) ? round.BestOf : 1,
            game.LegNumber,
            LegWins(legs.Where(l => l.LegNumber < game.LegNumber || l.Id == game.Id)).Select(w => new KoLegWinDto(w.Key, w.Value)).ToList(),
            AdvanceOf(ko, round),
            ko.ResultPlayerIds.ToList());
    }
}

public record KoStateDto(Guid TournamentId, bool FinalStarted, bool Configured, int FinalPlaces, int DefaultRounds, int BoardCount, List<KoRoundDto> Rounds);

public record KoRoundDto(int Number, string Name, string AutoName, string? CustomName, int GameCount, int AdvancePerGame, int BestOf, int Rounds,
    int Players, List<KoHeatDto> Heats, List<KoGameDto> Games, bool Locked);

public record KoHeatDto(int Heat, bool Released, bool Ready, int Games);

public record KoGameDto(Guid Id, int Round, int Position, string Label, bool IsThirdPlace, int Heat, Guid? BoardId, int? BoardNumber,
    bool Released, bool Started, bool Decided, bool ShowOnLeinwand, int BestOf, int Advance, List<KoSlotDto> Slots, List<Guid> Result,
    List<KoLegWinDto> LegWins, GameDto? CurrentLeg, DateTime? ChangedAt);

public record KoSlotDto(int Index, Guid? PlayerId, string? Name, int? SeedRank, string? Placeholder, string? Mark);

public record KoLegWinDto(Guid PlayerId, int Wins);

public record GameKoInfoDto(Guid KoGameId, string RoundName, string? GameLabel, bool IsFinal, int BestOf, int LegNumber, List<KoLegWinDto> LegWins,
    int Advance, List<Guid> Result);
