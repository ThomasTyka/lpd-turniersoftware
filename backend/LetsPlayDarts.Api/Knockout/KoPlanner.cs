using LetsPlayDarts.Domain.Entities;

namespace LetsPlayDarts.Api.Knockout;

/// <param name="GameCount">Spiele in der Runde.</param>
/// <param name="AdvancePerGame">„Weiter pro Spiel“.</param>
/// <param name="BestOf">1/3/5, nur bei 1 gegen 1 wirksam.</param>
/// <param name="Rounds">Runden pro Spiel/Satz.</param>
public record KoRoundConfig(int GameCount, int AdvancePerGame, int BestOf, int Rounds);

/// <summary>
/// Reine Rechenregeln für Paket 5 (ohne Datenbank): Spielgrößen, Setzliste
/// (P5-03, E-08), feste Wege im Baum inkl. „über Kreuz“ (E-47), Durchgänge
/// und Boards (P5-02, P5-05) und Rundennamen (P5-06).
/// </summary>
public static class KoPlanner
{
    /// <summary>Spieler pro Spiel: so gleichmäßig wie möglich (die ersten Spiele bekommen den Rest).</summary>
    public static List<int> GameSizes(int players, int games)
    {
        var sizes = new List<int>();
        for (var i = 0; i < games; i++)
            sizes.Add(players / games + (i < players % games ? 1 : 0));
        return sizes;
    }

    /// <summary>Prüft eine Runde: jedes Spiel mindestens 2 Spieler, „weiter“ kleiner als das kleinste Spiel.</summary>
    public static void Validate(int players, KoRoundConfig cfg)
    {
        if (cfg.GameCount < 1)
            throw new ArgumentException("Mindestens ein Spiel pro Runde.");
        if (players < cfg.GameCount * 2)
            throw new ArgumentException($"{players} Spieler reichen nicht für {cfg.GameCount} Spiele (mindestens 2 pro Spiel).");
        var smallest = GameSizes(players, cfg.GameCount).Min();
        if (cfg.AdvancePerGame < 1 || cfg.AdvancePerGame >= smallest)
            throw new ArgumentException($"„Weiter pro Spiel“ muss zwischen 1 und {smallest - 1} liegen.");
        if (cfg.BestOf is not (1 or 3 or 5))
            throw new ArgumentException("Best of muss 1, 3 oder 5 sein.");
    }

    /// <summary>
    /// Vorschlag für die Runden nach einer Runde mit <paramref name="playersAfter"/>
    /// Weitergekommenen (E-47): danach 1 gegen 1 bis zum Finale; bei
    /// ungerader Zahl ein Spiel zu dritt bzw. ein gemeinsames Finale (bis 5).
    /// </summary>
    public static List<KoRoundConfig> DefaultFollowing(int playersAfter, int bestOf, int rounds)
    {
        var list = new List<KoRoundConfig>();
        var p = playersAfter;
        while (p > 1)
        {
            KoRoundConfig cfg = p % 2 == 0
                ? new(p / 2, 1, bestOf, rounds)
                : p <= 5 ? new(1, 1, bestOf, rounds) : new(p / 2, 1, bestOf, rounds);
            list.Add(cfg);
            p = cfg.GameCount * cfg.AdvancePerGame;
        }
        return list;
    }

    /// <summary>Standard-Setzreihenfolge (E-08), z. B. für 8: 1,8,4,5,2,7,3,6.</summary>
    public static List<int> BuildSeedOrder(int bracketSize)
    {
        var seeds = new List<int> { 1 };
        while (seeds.Count < bracketSize)
        {
            var n = seeds.Count * 2 + 1;
            var next = new List<int>(seeds.Count * 2);
            foreach (var s in seeds)
            {
                next.Add(s);
                next.Add(n - s);
            }
            seeds = next;
        }
        return seeds;
    }

    /// <summary>
    /// Reihenfolge der 1-gegen-1-Paarungen im Baum (E-08): Paarung k = Setzplatz
    /// k gegen p+1−k; platziert wie bisher (1–8, 4–5, 2–7, 3–6).
    /// </summary>
    public static List<int> PairOrder(int pairs)
    {
        var size = 1;
        while (size < pairs) size *= 2;
        return BuildSeedOrder(size).Where(k => k <= pairs).ToList();
    }

    /// <summary>
    /// Runde 1 (P5-03): 1 gegen 1 von außen nach innen; Gruppen der Reihe nach
    /// (16 in 4: 1/5/9/13, 2/6/10/14 …). Liefert pro Spiel die Setzplätze (1-basiert).
    /// </summary>
    public static List<List<int>> SeedFirstRound(int players, int games)
    {
        if (players == games * 2)
        {
            return PairOrder(games).Select(k => new List<int> { k, players + 1 - k }).ToList();
        }

        var result = Enumerable.Range(0, games).Select(_ => new List<int>()).ToList();
        for (var seed = 1; seed <= players; seed++)
            result[(seed - 1) % games].Add(seed);
        return result;
    }

    /// <summary>
    /// Feste Wege für eine Folgerunde: pro Spiel die Herkunft (Spiel der
    /// vorigen Runde, Platz darin). 1 gegen 1 → 1 gegen 1 wie im Baum; „2 weiter“
    /// → 1 gegen 1 über Kreuz (E-47); sonst nach Platz und Spiel gereiht wie Runde 1.
    /// </summary>
    public static List<List<(int Position, int Place)>> FollowingSources(int prevGames, int prevAdvance, KoRoundConfig cfg)
    {
        var players = prevGames * prevAdvance;
        var games = cfg.GameCount;
        var oneOnOne = players == games * 2;

        if (oneOnOne && prevAdvance == 1 && prevGames == games * 2)
            return Enumerable.Range(0, games).Select(k => new List<(int, int)> { (2 * k, 1), (2 * k + 1, 1) }).ToList();

        if (oneOnOne && prevAdvance == 2 && prevGames == games && prevGames >= 2)
        {
            if (prevGames % 2 == 0)
            {
                var first = new List<List<(int, int)>>();
                var second = new List<List<(int, int)>>();
                for (var k = 0; k < prevGames / 2; k++)
                {
                    first.Add([(2 * k, 1), (2 * k + 1, 2)]);
                    second.Add([(2 * k + 1, 1), (2 * k, 2)]);
                }
                return [.. first, .. second];
            }
            return Enumerable.Range(0, prevGames).Select(i => new List<(int, int)> { (i, 1), ((i + 1) % prevGames, 2) }).ToList();
        }

        var qualifiers = new List<(int, int)>();
        for (var place = 1; place <= prevAdvance; place++)
            for (var pos = 0; pos < prevGames; pos++)
                qualifiers.Add((pos, place));
        return SeedFirstRound(players, games)
            .Select(seeds => seeds.Select(s => qualifiers[s - 1]).ToList())
            .ToList();
    }

    /// <summary>Durchgänge so wenige wie nötig, gleichmäßig (8 an 5 Boards = 4 + 4; 10 an 4 = 4 + 3 + 3).</summary>
    public static List<int> HeatSizes(int games, int boards)
    {
        if (boards <= 0 || games <= boards)
            return [games];
        var heats = (games + boards - 1) / boards;
        return Enumerable.Range(0, heats).Select(i => games / heats + (i < games % heats ? 1 : 0)).ToList();
    }

    /// <summary>Für m Spiele gleichzeitig die mittleren Boards (P5-05).</summary>
    public static List<T> MiddleBoards<T>(IReadOnlyList<T> boardsByNumber, int count)
    {
        if (boardsByNumber.Count == 0)
            return [];
        var start = Math.Max(0, (boardsByNumber.Count - count) / 2);
        return boardsByNumber.Skip(start).Take(count).ToList();
    }

    /// <summary>Das mittlere Board (Finale, P5-05).</summary>
    public static T? MiddleBoard<T>(IReadOnlyList<T> boardsByNumber) =>
        boardsByNumber.Count == 0 ? default : boardsByNumber[(boardsByNumber.Count - 1) / 2];

    /// <summary>Rundenname nach Spielerzahl (P5-06), englisch.</summary>
    public static string AutoName(int playersInRound, bool isLastRound) =>
        isLastRound ? "Final"
        : playersInRound == 4 ? "Semi-Final"
        : playersInRound == 8 ? "Quarter-Final"
        : $"Round of {playersInRound}";

    public const string ThirdPlaceName = "3rd Place";
}
