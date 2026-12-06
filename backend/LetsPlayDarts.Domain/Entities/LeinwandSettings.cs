namespace LetsPlayDarts.Domain.Entities;

/// <summary>
/// Leinwand scene-rotation configuration for an event ("Playlists: Szenen
/// rotieren automatisch im einstellbaren Takt - oder du schaltest manuell
/// um, z. B. fürs Finale: nur das Finale, groß", project plan 3.3). One
/// row per event, keyed by EventId - only a single, shared Leinwand is
/// modeled for now, not multiple independently configured screens.
/// </summary>
public class LeinwandSettings
{
    public Guid EventId { get; private set; }

    private readonly List<string> _activeScenes = ["scores", "leaderboard"];
    public IReadOnlyList<string> ActiveScenes => _activeScenes;

    public int IntervalSeconds { get; private set; } = 10;

    /// <summary>
    /// When set, the Leinwand shows only this scene instead of rotating.
    /// </summary>
    public string? PinnedScene { get; private set; }

    // ---- Leinwand-Startwerte (P1-21, P4-40): gespeichert ab Paket 1b,
    //      angewendet von der Leinwand mit Paket 4 ----

    public const string OutputTv = "TV";
    public const string OutputBeamer = "Beamer";

    /// <summary>Ausgabe „TV“ oder „Beamer“ (P4-40, ersetzt hell/dunkel).</summary>
    public string Output { get; private set; } = OutputTv;

    /// <summary>Tempo der Rangliste: Sekunden pro Seite/Schritt.</summary>
    public int ScrollSeconds { get; private set; } = 8;

    /// <summary>Schrittweite der Rangliste: Zeilen pro Schritt.</summary>
    public int ScrollStepRows { get; private set; } = 5;

    /// <summary>Rangliste auf der Leinwand angehalten (Leinwand-Steuerung P3-02, angewendet ab Paket 4).</summary>
    public bool Paused { get; private set; }

    public void SetPaused(bool paused) => Paused = paused;

    /// <summary>Tempo der Rangliste 2–15 s (P4-03).</summary>
    public const int MinScrollSeconds = 2;
    public const int MaxScrollSeconds = 15;

    // ---- „Leinwand zeigt“ (Paket 4, P4-31; Paket 5 ergänzt Turnierbaum,
    //      Spiele, Siegersheet nach P5-11). Genau eine Ansicht ist aktiv,
    //      kein automatischer Wechsel. Gespeichert im bisherigen Feld
    //      PinnedScene, ohne Wert gilt „Welcome“. ----

    public const string ViewWelcome = "welcome";
    public const string ViewLeaderboard = "leaderboard";
    public const string ViewBracket = "bracket";
    public const string ViewGames = "games";
    public const string ViewCeremony = "ceremony";
    public static readonly IReadOnlyList<string> Views = [ViewWelcome, ViewLeaderboard, ViewBracket, ViewGames, ViewCeremony];

    /// <summary>Was die Leinwand gerade zeigt (Standard Welcome, P4-31).</summary>
    public string View => PinnedScene is { } scene && Views.Contains(scene) ? scene : ViewWelcome;

    public void SetView(string view)
    {
        if (!Views.Contains(view))
            throw new ArgumentException($"Unbekannte Leinwand-Ansicht „{view}“.", nameof(view));
        PinnedScene = view;
    }

    public void SetStartValues(string output, int scrollSeconds, int scrollStepRows)
    {
        if (output != OutputTv && output != OutputBeamer)
            throw new ArgumentException("Ausgabe muss „TV“ oder „Beamer“ sein.", nameof(output));
        if (scrollSeconds is < MinScrollSeconds or > MaxScrollSeconds)
            throw new ArgumentException($"Das Tempo muss zwischen {MinScrollSeconds} und {MaxScrollSeconds} Sekunden liegen.", nameof(scrollSeconds));
        if (scrollStepRows is < 1 or > 50)
            throw new ArgumentException("Die Schrittweite muss zwischen 1 und 50 Zeilen liegen.", nameof(scrollStepRows));

        Output = output;
        ScrollSeconds = scrollSeconds;
        ScrollStepRows = scrollStepRows;
    }

    private LeinwandSettings()
    {
    }

    public LeinwandSettings(Guid eventId)
    {
        EventId = eventId;
    }

    public void Update(IReadOnlyList<string> activeScenes, int intervalSeconds, string? pinnedScene)
    {
        if (intervalSeconds <= 0)
            throw new ArgumentException("intervalSeconds must be positive.", nameof(intervalSeconds));

        _activeScenes.Clear();
        _activeScenes.AddRange(activeScenes.Distinct());
        IntervalSeconds = intervalSeconds;
        PinnedScene = pinnedScene;
    }
}
