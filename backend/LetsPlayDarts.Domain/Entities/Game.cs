using LetsPlayDarts.Domain.Enums;

namespace LetsPlayDarts.Domain.Entities;

/// <summary>
/// A single game within a tournament, in one of two modes: Highscore (each
/// player throws a fixed number of rounds, the highest total wins) or X01
/// (each player starts at a fixed score and counts down to exactly zero,
/// first there wins).
/// </summary>
public class Game
{
    public Guid Id { get; private set; }

    public Guid TournamentId { get; private set; }

    /// <summary>
    /// The board this game is played on. A board monitor watches this to
    /// know which game to display (see project plan 3.1/3.2).
    /// </summary>
    public Guid BoardId { get; private set; }

    public GameMode Mode { get; private set; }

    /// <summary>
    /// Number of rounds for Highscore, snapshotted from the tournament's game
    /// settings at creation time so the game stays consistent even if settings
    /// change later. Null for X01, which has no fixed round count.
    /// </summary>
    public int? Rounds { get; private set; }

    /// <summary>
    /// Starting score for X01 (301 or 501), snapshotted at creation time.
    /// Null for Highscore.
    /// </summary>
    public int? StartScore { get; private set; }

    public GameStatus Status { get; private set; }

    public DateTime StartedAt { get; private set; }

    /// <summary>K.O.-Spiel, zu dem dieses Spiel (Satz) gehört (Paket 5); null in der Vorrunde.</summary>
    public Guid? KoGameId { get; private set; }

    /// <summary>Satz-Nummer bei Best of (1, 2, …); 1 bei allen anderen K.O.-Spielen, 0 in der Vorrunde.</summary>
    public int LegNumber { get; private set; }

    /// <summary>
    /// Wie viele Plätze „entscheidend“ sind (P5-09): bei Gleichstand an der
    /// Grenze zwischen Platz N und N+1 folgt ein Shootout. null = Vorrunde,
    /// dort gibt es kein Shootout.
    /// </summary>
    public int? DecisivePlaces { get; private set; }

    /// <summary>
    /// Zeitpunkt, zu dem der letzte Wurf das Spiel beendet hat (Status
    /// Finished). Null, solange es läuft. Grundlage für das automatische
    /// Abschließen nach 5 Minuten (E-06).
    /// </summary>
    public DateTime? FinishedAt { get; private set; }

    /// <summary>
    /// Zeitpunkt von „Spiel beenden“ (P2-14) bzw. des automatischen
    /// Abschließens (E-06). Erst ab dann zählt das Spiel in der Rangliste.
    /// </summary>
    public DateTime? ClosedAt { get; private set; }

    /// <summary>True, wenn das Spiel nicht am Tablet, sondern automatisch abgeschlossen wurde (E-06).</summary>
    public bool AutoClosed { get; private set; }

    /// <summary>Die Turnierleitung hat den Hinweis „Board X: automatisch beendet“ quittiert.</summary>
    public bool AutoCloseNoticeAcknowledged { get; private set; }

    public bool IsClosed => ClosedAt is not null;

    private readonly List<GameEntry> _entries = [];
    public IReadOnlyCollection<GameEntry> Entries => _entries;

    private Game()
    {
    }

    /// <summary>
    /// Creates a new game for the given players. Exactly one of
    /// <paramref name="rounds"/> (Highscore) or <paramref name="startScore"/>
    /// (X01) must be set, matching <paramref name="mode"/> - mirrors the
    /// validation already done once at the tournament-settings level
    /// (GameSettings), repeated here since Game is constructed independently.
    /// </summary>
    public Game(Guid tournamentId, Guid boardId, GameMode mode, int? rounds, int? startScore, IEnumerable<Guid> playerIds, Guid? koGameId = null, int legNumber = 0, int? decisivePlaces = null)
    {
        if (mode == GameMode.Highscore && rounds is not (> 0))
            throw new ArgumentException("Rounds must be positive for Highscore.", nameof(rounds));

        if (mode == GameMode.Highscore && startScore is not null)
            throw new ArgumentException("Highscore must not define a start score.", nameof(startScore));

        if (mode == GameMode.X01 && startScore is null)
            throw new ArgumentException("X01 requires a start score.", nameof(startScore));

        if (mode == GameMode.X01 && rounds is not null)
            throw new ArgumentException("X01 must not define a round count.", nameof(rounds));

        var ids = playerIds.ToList();
        if (ids.Count == 0)
            throw new ArgumentException("A game needs at least one player.", nameof(playerIds));

        if (ids.Distinct().Count() != ids.Count)
            throw new ArgumentException("A player cannot appear twice in the same game.", nameof(playerIds));

        Id = Guid.NewGuid();
        TournamentId = tournamentId;
        BoardId = boardId;
        Mode = mode;
        Rounds = rounds;
        StartScore = startScore;
        Status = GameStatus.InProgress;
        StartedAt = DateTime.UtcNow;
        KoGameId = koGameId;
        LegNumber = legNumber;
        DecisivePlaces = decisivePlaces is { } d && d < ids.Count ? d : null;

        for (var i = 0; i < ids.Count; i++)
            _entries.Add(new GameEntry(ids[i], i));
    }

    /// <summary>
    /// Whose turn it is: players throw in a fixed rotation (GameEntry.TurnOrder,
    /// set at creation time), one round each before the rotation repeats - the
    /// way a real Highscore game is actually played, not free-for-all entry.
    /// The player with the fewest recorded rounds so far is next; ties
    /// (nobody has thrown this round yet) go to whoever comes first in that
    /// rotation. TurnOrder is used rather than in-memory list order because
    /// EF Core does not guarantee an owned collection reloads in insertion
    /// order. Null once the game is no longer in progress.
    /// </summary>
    public Guid? CurrentTurnPlayerId
    {
        get
        {
            if (Status != GameStatus.InProgress)
                return null;

            if (!RegularComplete)
                return _entries
                    .OrderBy(e => e.RoundScores.Count)
                    .ThenBy(e => e.TurnOrder)
                    .First()
                    .PlayerId;

            // Shootout (P5-09): wer im laufenden Shootout noch nicht geworfen hat, in Wurfreihenfolge.
            var shootout = OpenShootout();
            return shootout?.Players
                .Where(e => e.ShootoutScores.Count == shootout.Value.Depth)
                .OrderBy(e => e.TurnOrder)
                .Select(e => (Guid?)e.PlayerId)
                .FirstOrDefault();
        }
    }

    /// <summary>Alle regulären Runden gespielt (Highscore) bzw. ausgecheckt (X01).</summary>
    public bool RegularComplete =>
        Mode == GameMode.Highscore
            ? _entries.All(e => e.RoundScores.Count >= Rounds!.Value)
            : _entries.Any(e => StartScore!.Value - e.Total == 0);

    /// <summary>
    /// Offenes Shootout (P5-09): Gleichstand genau an der entscheidenden
    /// Grenze (weiter/raus bzw. Sieg). Depth = wievieltes Shootout (0-basiert);
    /// Players = wer daran teilnimmt. Bei erneutem Gleichstand folgt das
    /// nächste Shootout nur unter den weiterhin Gleichen. null = nichts offen.
    /// </summary>
    public (List<GameEntry> Players, int Depth)? OpenShootout()
    {
        if (DecisivePlaces is not { } places || Mode != GameMode.Highscore || !RegularComplete)
            return null;
        if (places >= _entries.Count)
            return null;

        var sorted = _entries.OrderByDescending(e => e.Total).ToList();
        var border = sorted[places - 1].Total;
        if (sorted[places].Total != border)
            return null;

        var group = sorted.Where(e => e.Total == border).ToList();
        var need = places - sorted.Count(e => e.Total > border);
        for (var depth = 0; ; depth++)
        {
            if (group.Any(e => e.ShootoutScores.Count <= depth))
                return (group, depth);

            var byShot = group.OrderByDescending(e => e.ShootoutScores[depth]).ToList();
            var shotBorder = byShot[need - 1].ShootoutScores[depth];
            if (byShot[need].ShootoutScores[depth] != shotBorder)
                return null;
            need -= byShot.Count(e => e.ShootoutScores[depth] > shotBorder);
            group = byShot.Where(e => e.ShootoutScores[depth] == shotBorder).ToList();
        }
    }

    /// <summary>Teilnehmer des laufenden Shootouts (leer, wenn keins läuft).</summary>
    public IReadOnlyList<Guid> ShootoutPlayerIds =>
        Status == GameStatus.InProgress && OpenShootout() is { } open ? open.Players.Select(e => e.PlayerId).ToList() : [];

    /// <summary>Nummer des laufenden Shootouts (1, 2, …), 0 wenn keins läuft.</summary>
    public int ShootoutNumber => Status == GameStatus.InProgress && OpenShootout() is { } open ? open.Depth + 1 : 0;

    /// <summary>
    /// Records one turn (3-dart sum) for a player. Must be that player's
    /// turn (see CurrentTurnPlayerId) - players alternate, they can't throw
    /// twice in a row while someone else is still waiting on their round.
    /// Highscore finishes once every player has recorded all rounds. X01
    /// finishes the moment a player's remaining score hits exactly zero; a
    /// throw that would take it below zero is a bust and rejected outright
    /// (mirrors the old system: the scorer re-enters rather than the turn
    /// silently passing with the throw zeroed out).
    /// </summary>
    public void RecordTurn(Guid playerId, int score)
    {
        if (Status != GameStatus.InProgress)
            throw new InvalidOperationException($"Cannot record a turn for a game in status {Status}.");

        var entry = _entries.FirstOrDefault(e => e.PlayerId == playerId)
            ?? throw new ArgumentException("This player is not part of the game.", nameof(playerId));

        if (playerId != CurrentTurnPlayerId)
            throw new InvalidOperationException("It is not this player's turn yet.");

        if (Mode == GameMode.X01 && score > StartScore!.Value - entry.Total)
            throw new ArgumentException("Bust: der Wurf ist höher als der verbleibende Rest.", nameof(score));

        if (RegularComplete)
            entry.RecordShootout(score);
        else
            entry.RecordScore(score);

        UpdateStatus();
    }

    /// <summary>Fertig, wenn alle Runden gespielt sind und kein Shootout mehr offen ist.</summary>
    private void UpdateStatus()
    {
        if (RegularComplete && OpenShootout() is null)
            MarkFinished();
        else
            Reopen();
    }

    /// <summary>Eine Änderung an den regulären Würfen macht ein bisheriges Shootout ungültig.</summary>
    private void ResetShootout()
    {
        foreach (var e in _entries)
            e.ClearShootout();
    }

    private void MarkFinished()
    {
        Status = GameStatus.Finished;
        FinishedAt ??= DateTime.UtcNow;
    }

    /// <summary>
    /// Spiel wieder öffnen (eine Korrektur macht es unvollständig). Ein
    /// bereits abgeschlossenes Spiel bleibt abgeschlossen – das kann nur die
    /// Turnierleitung (P3-04), und dann bleibt es in der Rangliste.
    /// </summary>
    private void Reopen()
    {
        if (Status != GameStatus.Finished) return;
        Status = GameStatus.InProgress;
        if (!IsClosed) FinishedAt = null;
    }

    /// <summary>
    /// „Spiel beenden“ (P2-14) bzw. automatisches Abschließen (E-06): erst
    /// danach zählt das Spiel in der Rangliste. Nur ein fertig gespieltes
    /// Spiel kann abgeschlossen werden; ein zweites Mal ist ein No-op.
    /// </summary>
    public void Close(bool automatic)
    {
        if (Status != GameStatus.Finished)
            throw new InvalidOperationException("Nur ein fertig gespieltes Spiel kann beendet werden.");
        if (IsClosed) return;

        ClosedAt = DateTime.UtcNow;
        AutoClosed = automatic;
    }

    public void AcknowledgeAutoCloseNotice() => AutoCloseNoticeAcknowledged = true;

    /// <summary>
    /// Undoes a player's most recently recorded turn ("Wurf-Korrektur",
    /// project plan 3.1). Re-opens the game if it had just finished, since
    /// it's no longer true that every player has recorded all rounds.
    /// </summary>
    public void RemoveLastTurn(Guid playerId)
    {
        var entry = _entries.FirstOrDefault(e => e.PlayerId == playerId)
            ?? throw new ArgumentException("This player is not part of the game.", nameof(playerId));

        // Im Shootout nimmt „Rückgängig“ nur die letzte Shootout-Aufnahme zurück.
        if (entry.ShootoutScores.Count > 0)
        {
            entry.RemoveLastShootout();
            UpdateStatus();
            return;
        }

        entry.RemoveLastScore();
        ResetShootout();
        UpdateStatus();
    }

    /// <summary>
    /// Overwrites one of a player's already-recorded throws in place, not
    /// just the latest one ("Wurf-Korrektur" on an arbitrary past throw -
    /// matches the old system's per-throw edit screen). Only checks that
    /// the edited total still fits the start score for X01 - it does not
    /// re-validate every throw since as a bust sequence, same trade-off as
    /// ChangeBoard's doc comment on not replicating the old system's full
    /// after-the-fact rewrite. Reopens the game if it had finished, same as
    /// RemoveLastTurn, since the edit can change whether it still has.
    /// </summary>
    public void SetPlayerThrow(Guid playerId, int throwIndex, int score)
    {
        var entry = _entries.FirstOrDefault(e => e.PlayerId == playerId)
            ?? throw new ArgumentException("This player is not part of the game.", nameof(playerId));

        if (throwIndex < 0 || throwIndex >= entry.RoundScores.Count)
            throw new ArgumentOutOfRangeException(nameof(throwIndex));

        if (Mode == GameMode.X01)
        {
            var prospectiveTotal = entry.Total - entry.RoundScores[throwIndex] + score;
            if (prospectiveTotal > StartScore!.Value)
                throw new ArgumentException("Der Gesamtwurf würde den Startwert überschreiten.", nameof(score));
        }

        var before = entry.RoundScores[throwIndex];
        entry.SetScoreAt(throwIndex, score);

        // Eine geänderte Zahl kann einen Gleichstand auflösen oder erzeugen –
        // ein bisheriges Shootout gilt dann nicht mehr (P5-09).
        if (before != score)
            ResetShootout();
        UpdateStatus();
    }

    /// <summary>
    /// Reassigns this game to a different board - only allowed before any
    /// throw has been recorded, e.g. to correct a mis-click when starting
    /// the game. A stripped-down version of the old system's full "edit a
    /// running game" (which also allowed changing mode/rounds/participants
    /// after throws existed) - deliberately not replicated as-is, since our
    /// stricter turn-order/bust rules make an after-the-fact rewrite risky.
    /// </summary>
    public void ChangeBoard(Guid boardId)
    {
        if (_entries.Any(e => e.RoundScores.Count > 0))
            throw new InvalidOperationException("Cannot change the board once a throw has been recorded.");

        BoardId = boardId;
    }

    /// <summary>
    /// Clears every throw for a single player ("Wurf-Korrektur" on the
    /// player level, project plan / old system had four correction levels -
    /// round, player, and a global "all throws" reset in addition to the
    /// single-throw undo above).
    /// </summary>
    public void RemoveAllTurnsForPlayer(Guid playerId)
    {
        var entry = _entries.FirstOrDefault(e => e.PlayerId == playerId)
            ?? throw new ArgumentException("This player is not part of the game.", nameof(playerId));

        entry.ClearScores();
        ResetShootout();
        UpdateStatus();
    }

    /// <summary>
    /// Clears every throw for every player, restarting the game from
    /// scratch without recreating it (keeps the same Id/board/knockout or
    /// group linkage) - the global "Alle Würfe" correction level.
    /// </summary>
    public void ResetAllTurns()
    {
        foreach (var entry in _entries)
            entry.ClearScores();

        Reopen();
    }

    /// <summary>
    /// Current standings: highest total first for Highscore (bei Gleichstand
    /// entscheiden die Shootouts der Reihe nach), lowest remaining score
    /// first for X01 (closest to checkout leads).
    /// </summary>
    public IReadOnlyList<GameEntry> GetStandings()
    {
        if (Mode != GameMode.Highscore)
            return _entries.OrderBy(e => StartScore!.Value - e.Total).ToList();

        var depth = _entries.Count == 0 ? 0 : _entries.Max(e => e.ShootoutScores.Count);
        IOrderedEnumerable<GameEntry> ordered = _entries.OrderByDescending(e => e.Total);
        for (var d = 0; d < depth; d++)
        {
            var i = d;
            ordered = ordered.ThenByDescending(e => e.ShootoutScores.Count > i ? e.ShootoutScores[i] : -1);
        }
        return ordered.ToList();
    }
}
