using LetsPlayDarts.Api.Backup;

namespace LetsPlayDarts.Api.Endpoints;

/// <summary>P1-08: Backup-Stand (Kopfzeile der Turnierleitung) und „Backup laden“.</summary>
public static class BackupEndpoints
{
    /// <summary>Älter als das gilt der Stick-Stand als veraltet („Backup fehlt“).</summary>
    public static readonly TimeSpan StaleAfter = TimeSpan.FromMinutes(2);

    public static void MapBackupEndpoints(this WebApplication app)
    {
        var backup = app.MapGroup("/api/backup").RequireAuthorization();

        backup.MapGet("/", (BackupStore store) =>
        {
            var stick = store.ReadStick();
            var now = DateTime.UtcNow;
            // Grün nur, wenn der Helfer den Stick gerade sieht (≤ 2 min) und der neueste
            // Stand des Laptops schon drauf ist (kurz nach dem Sichern: 60 s Zeit zum Kopieren).
            var last = store.LastSnapshotAt;
            var stickOk = stick is { State: "ok", At: { } seen } && now - UtcTime.Of(seen) <= StaleAfter
                && (last is null || (stick.LastCopyAt is { } copied && UtcTime.Of(copied) >= last) || now - last < TimeSpan.FromSeconds(60));
            return Results.Ok(new BackupStatusDto(
                UtcTime.Of(store.LastSnapshotAt),
                stickOk,
                stick is null ? "Backup-Helfer läuft nicht" : stick.Message,
                stick?.Drive,
                stick?.Computer,
                UtcTime.Of(stick?.LastCopyAt),
                (stick?.Available ?? []).OrderByDescending(b => b.At).Select(b => b with { At = UtcTime.Of(b.At) }).ToList(),
                store.Restore with { At = UtcTime.Of(store.Restore.At) }));
        });

        backup.MapPost("/restore", (RestoreRequest request, BackupStore store) =>
        {
            var stick = store.ReadStick();
            var match = stick?.Available?.FirstOrDefault(b => b.Computer == request.Computer && b.File == request.File);
            if (match is null) return Results.BadRequest("Diesen Stand gibt es auf dem Stick nicht (mehr).");
            store.RequestRestore(match.Computer, match.File);
            return Results.Accepted();
        });
    }
}

public record RestoreRequest(string Computer, string File);

/// <param name="StickOk">Stick steckt, der Helfer meldet sich, und der neueste Stand ist kopiert.</param>
public record BackupStatusDto(
    DateTime? LastSnapshotAt,
    bool StickOk,
    string? Message,
    string? Drive,
    string? Computer,
    DateTime? LastCopyAt,
    List<StickBackup> Available,
    RestoreState Restore);
