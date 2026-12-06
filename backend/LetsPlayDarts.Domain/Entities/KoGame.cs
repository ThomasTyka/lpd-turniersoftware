namespace LetsPlayDarts.Domain.Entities;

/// <summary>
/// Ein K.O.-Spiel (Paket 5): N Spieler, von denen <see cref="KoRound.AdvancePerGame"/>
/// weiterkommen. 1 gegen 1 mit Best of ist nur der Sonderfall mit 2 Spielern
/// (E-47). Gespielt wird es als ein oder mehrere <see cref="Game"/> (Sätze),
/// die über <see cref="Game.KoGameId"/> verknüpft sind.
/// </summary>
public class KoGame
{
    public Guid Id { get; private set; }

    public Guid TournamentId { get; private set; }

    public int RoundNumber { get; private set; }

    /// <summary>Platz in der Runde (0-basiert, Reihenfolge im Baum).</summary>
    public int Position { get; private set; }

    /// <summary>Spiel um Platz 3 – gehört zur Final-Runde.</summary>
    public bool IsThirdPlace { get; private set; }

    private readonly List<KoSlot> _slots = [];

    /// <summary>Plätze in fester Reihenfolge (Index) – die Datenbank liefert sie ungeordnet.</summary>
    public IReadOnlyList<KoSlot> Slots => _slots.OrderBy(s => s.Index).ToList();

    public Guid? BoardId { get; private set; }

    /// <summary>Durchgang innerhalb der Runde (1, 2, …, P5-02).</summary>
    public int Heat { get; private set; } = 1;

    /// <summary>Von der Turnierleitung freigegeben (P5-07) – erst dann am Tablet.</summary>
    public bool Released { get; private set; }

    /// <summary>Zeitpunkt der letzten Änderung nach der Freigabe (Tablet zeigt „Geändert“).</summary>
    public DateTime? ChangedAfterReleaseAt { get; private set; }

    /// <summary>Haken „Leinwand“ für die Ansicht „Spiele“ (P5-11).</summary>
    public bool ShowOnLeinwand { get; private set; }

    /// <summary>Endstand: Spieler in Platzreihenfolge, sobald entschieden; sonst leer.</summary>
    private readonly List<Guid> _resultPlayerIds = [];
    public IReadOnlyList<Guid> ResultPlayerIds => _resultPlayerIds;

    public bool IsDecided => _resultPlayerIds.Count > 0;

    private KoGame()
    {
    }

    public KoGame(Guid tournamentId, int roundNumber, int position, bool isThirdPlace, IEnumerable<KoSlot> slots)
    {
        Id = Guid.NewGuid();
        TournamentId = tournamentId;
        RoundNumber = roundNumber;
        Position = position;
        IsThirdPlace = isThirdPlace;
        _slots.AddRange(slots);
        for (var i = 0; i < _slots.Count; i++)
            _slots[i].SetIndex(i);
    }

    public IEnumerable<Guid> PlayerIds => Slots.Where(s => s.PlayerId is not null).Select(s => s.PlayerId!.Value);

    public bool IsComplete => _slots.All(s => s.PlayerId is not null);

    public void Plan(Guid? boardId, int heat)
    {
        if (heat < 1)
            throw new ArgumentException("Durchgang ab 1.", nameof(heat));
        BoardId = boardId;
        Heat = heat;
        TouchIfReleased();
    }

    public void SetShowOnLeinwand(bool show) => ShowOnLeinwand = show;

    public void Release()
    {
        if (!IsComplete)
            throw new InvalidOperationException("Es stehen noch nicht alle Spieler fest.");
        if (BoardId is null)
            throw new InvalidOperationException("Es ist noch kein Board zugewiesen.");
        Released = true;
    }

    public void TouchIfReleased()
    {
        if (Released)
            ChangedAfterReleaseAt = DateTime.UtcNow;
    }

    public void SetResult(IReadOnlyList<Guid>? placesInOrder)
    {
        _resultPlayerIds.Clear();
        if (placesInOrder is not null)
            _resultPlayerIds.AddRange(placesInOrder);
    }
}

/// <summary>
/// Ein Platz in einem K.O.-Spiel: entweder schon besetzt (Spieler) oder ein
/// fester Weg aus der Vorrunde (Setzplatz) bzw. aus einem Spiel der vorigen
/// Runde („Sieger Spiel 3“, „2. Spiel 1“, E-47).
/// </summary>
public class KoSlot
{
    public Guid Id { get; private set; }

    public int Index { get; private set; }

    public Guid? PlayerId { get; private set; }

    /// <summary>Platz in der Vorrunden-Rangliste des Spielers (Setzliste, Gleichstand unter Weitergekommenen).</summary>
    public int? SeedRank { get; private set; }

    /// <summary>Herkunft: Runde, Spiel (Position) und Platz im Spiel; null in Runde 1.</summary>
    public int? SourceRound { get; private set; }
    public int? SourcePosition { get; private set; }
    public int? SourcePlace { get; private set; }

    /// <summary>„getauscht“ / „ersetzt“ nach einer Änderung von Hand (P5-04).</summary>
    public string? Mark { get; private set; }

    public const string MarkSwapped = "getauscht";
    public const string MarkReplaced = "ersetzt";

    private KoSlot()
    {
    }

    public static KoSlot Seeded(Guid playerId, int seedRank) => new() { Id = Guid.NewGuid(), PlayerId = playerId, SeedRank = seedRank };

    public static KoSlot From(int sourceRound, int sourcePosition, int sourcePlace) =>
        new() { Id = Guid.NewGuid(), SourceRound = sourceRound, SourcePosition = sourcePosition, SourcePlace = sourcePlace };

    internal void SetIndex(int index) => Index = index;

    /// <summary>Automatisch aus dem Ergebnis der vorigen Runde (kein Vermerk).</summary>
    public void Fill(Guid? playerId, int? seedRank)
    {
        PlayerId = playerId;
        SeedRank = playerId is null ? null : seedRank;
    }

    /// <summary>Von Hand geändert (Tauschen/Ersetzen) – mit Vermerk.</summary>
    public void SetManually(Guid playerId, int? seedRank, string mark)
    {
        PlayerId = playerId;
        SeedRank = seedRank;
        Mark = mark;
    }
}
