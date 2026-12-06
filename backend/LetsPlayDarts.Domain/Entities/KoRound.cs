namespace LetsPlayDarts.Domain.Entities;

/// <summary>
/// Eine K.O.-Runde (Paket 5, P5-01): wie viele Spiele, wie viele kommen pro
/// Spiel weiter, Best of (nur bei 1 gegen 1), Runden pro Spiel und ein
/// optionaler eigener Name (P5-06). Die Spiele selbst sind <see cref="KoGame"/>.
/// </summary>
public class KoRound
{
    public Guid Id { get; private set; }

    public Guid TournamentId { get; private set; }

    /// <summary>1 = erste K.O.-Runde, aufsteigend bis zum Finale.</summary>
    public int Number { get; private set; }

    public int GameCount { get; private set; }

    /// <summary>„Weiter pro Spiel“ – nur als Zahl (P5-01).</summary>
    public int AdvancePerGame { get; private set; }

    /// <summary>Best of 1/3/5 – gilt nur für Spiele mit genau 2 Spielern und 1 weiter.</summary>
    public int BestOf { get; private set; }

    /// <summary>Runden (Aufnahmen) pro Spiel bzw. Satz.</summary>
    public int Rounds { get; private set; }

    /// <summary>Von Hand vergebener Name (P5-06); null = automatisch nach Spielerzahl.</summary>
    public string? CustomName { get; private set; }

    private KoRound()
    {
    }

    public KoRound(Guid tournamentId, int number, int gameCount, int advancePerGame, int bestOf, int rounds)
    {
        Id = Guid.NewGuid();
        TournamentId = tournamentId;
        Number = number;
        SetConfig(gameCount, advancePerGame, bestOf, rounds);
    }

    public void SetConfig(int gameCount, int advancePerGame, int bestOf, int rounds)
    {
        if (gameCount < 1)
            throw new ArgumentException("Eine Runde braucht mindestens ein Spiel.", nameof(gameCount));
        if (advancePerGame < 1)
            throw new ArgumentException("Pro Spiel muss mindestens einer weiterkommen.", nameof(advancePerGame));
        if (bestOf is not (1 or 3 or 5))
            throw new ArgumentException("Best of muss 1, 3 oder 5 sein.", nameof(bestOf));
        if (rounds is < 1 or > 20)
            throw new ArgumentException("Runden pro Spiel: 1 bis 20.", nameof(rounds));

        GameCount = gameCount;
        AdvancePerGame = advancePerGame;
        BestOf = bestOf;
        Rounds = rounds;
    }

    public void Rename(string? name) => CustomName = string.IsNullOrWhiteSpace(name) ? null : name.Trim();
}
