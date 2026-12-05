using LetsPlayDarts.Domain.Entities;
using LetsPlayDarts.Infrastructure;

namespace LetsPlayDarts.Api.Endpoints;

/// <summary>
/// Spieler-Import (P1-22). Bekommt die schon zugeordneten Zeilen aus der
/// Turnierleitung und legt die Spieler an. Jede übersprungene Zeile kommt mit
/// Zeilennummer und Grund zurück, damit die Zusammenfassung
/// „Datei: 73 Zeilen → 70 importiert, 3 übersprungen“ stimmt.
/// </summary>
public static class PlayerImport
{
    public const int MaxRows = 5000;

    public const string ReasonNoName = "kein Name";
    public const string ReasonMissingPart = "Vor- oder Nachname fehlt";
    public const string ReasonInEvent = "schon im Event";

    public static string ReasonDuplicate(int firstLine) => $"doppelt in der Datei (wie Zeile {firstLine})";

    public static async Task<ImportPlayersResultDto> ImportAsync(Event eventEntity, ImportPlayerRowsRequest request, DartsDbContext db)
    {
        var rows = (request.Rows ?? []).Take(MaxRows).ToList();
        var skipped = new List<SkippedImportRowDto>();
        var created = new List<Player>();
        var teamsCreated = 0;
        // Name in der Datei → erste Zeile, in der er stand.
        var firstLineByName = new Dictionary<string, int>(StringComparer.OrdinalIgnoreCase);

        foreach (var row in rows)
        {
            var first = Clean(row.FirstName);
            var last = Clean(row.LastName);
            var nickname = Clean(row.Nickname);
            var shown = string.Join(' ', new[] { first, last }.Where(s => s.Length > 0));
            if (shown.Length == 0)
                shown = nickname;

            if (first.Length == 0 && last.Length == 0)
            {
                skipped.Add(new SkippedImportRowDto(row.Line, shown, ReasonNoName));
                continue;
            }
            if (first.Length == 0 || last.Length == 0)
            {
                skipped.Add(new SkippedImportRowDto(row.Line, shown, ReasonMissingPart));
                continue;
            }

            var key = $"{first}\u0001{last}";
            if (firstLineByName.TryGetValue(key, out var firstLine))
            {
                skipped.Add(new SkippedImportRowDto(row.Line, shown, ReasonDuplicate(firstLine)));
                continue;
            }
            firstLineByName[key] = row.Line;

            Player player;
            try
            {
                player = new Player(first, last, nickname.Length == 0 ? null : nickname);
                eventEntity.AddPlayer(player);
            }
            catch (ArgumentException)
            {
                // AddPlayer lehnt gleiche Vor- und Nachnamen im Event ab (E-26).
                skipped.Add(new SkippedImportRowDto(row.Line, shown, ReasonInEvent));
                continue;
            }
            created.Add(player);

            var teamName = Clean(row.Team);
            if (teamName.Length > 0)
            {
                var team = eventEntity.Teams.FirstOrDefault(t => string.Equals(t.Name, teamName, StringComparison.OrdinalIgnoreCase));
                if (team is null)
                {
                    eventEntity.AddTeam(new Team(teamName, [player.Id]));
                    teamsCreated++;
                }
                else
                {
                    team.AddPlayer(player.Id);
                }
            }
        }

        await db.SaveChangesAsync();
        return new ImportPlayersResultDto(rows.Count, created.Count, skipped.Count, skipped, teamsCreated, eventEntity.Players.Count, eventEntity.Teams.Count, created);
    }

    private static string Clean(string? value) => (value ?? string.Empty).Trim();
}

/// <param name="Line">Zeilennummer in der Datei (wie in Excel), für die Zusammenfassung.</param>
public record ImportPlayerRow(int Line, string? FirstName, string? LastName, string? Nickname, string? Team);

public record ImportPlayerRowsRequest(List<ImportPlayerRow> Rows);

public record SkippedImportRowDto(int Line, string Name, string Reason);

/// <param name="TotalRows">Zeilen mit Inhalt in der Datei (ohne Überschrift).</param>
public record ImportPlayersResultDto(
    int TotalRows,
    int Created,
    int Skipped,
    List<SkippedImportRowDto> SkippedRows,
    int TeamsCreated,
    int PlayersInEvent,
    int TeamsInEvent,
    List<Player> Players);
