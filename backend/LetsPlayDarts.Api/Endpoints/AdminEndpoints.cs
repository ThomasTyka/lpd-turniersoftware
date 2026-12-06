using System.Text.Json;

namespace LetsPlayDarts.Api.Endpoints;

/// <summary>
/// P1-17 (E-56): Updates nur über freigegebene Versionen aus dem Drive-Ordner
/// „Updates“ (Dateien LPD-v2.X.Y.lpdupdate). Der Container kann sich nicht
/// selbst erneuern – scripts/update-watcher.ps1 läuft unter Windows, liest
/// trigger.json aus ./update-ipc und meldet über status.json zurück.
/// „check“ sucht die neueste Version, „install“ installiert genau eine.
/// </summary>
public static class AdminEndpoints
{
    private const string IpcDir = "/update-ipc";
    private static string TriggerPath => Path.Combine(IpcDir, "trigger.json");
    private static string StatusPath => Path.Combine(IpcDir, "status.json");

    /// <summary>Installierte Version – beim Bauen der Update-Datei ins Image geschrieben.</summary>
    public static string InstalledVersion(IConfiguration config) => config["LPD_VERSION"] is { Length: > 0 } v ? v : "entwicklung";

    public static void MapAdminEndpoints(this WebApplication app)
    {
        // Anonym: welche Version läuft (Turnierleitung, Anleitung, Support).
        app.MapGet("/api/version", (IConfiguration config) => Results.Ok(new { version = InstalledVersion(config) }));

        var admin = app.MapGroup("/api/admin").RequireAuthorization();

        admin.MapPost("/update/check", (IConfiguration config) => Trigger(config, new { action = "check", requestedAt = DateTimeOffset.UtcNow }, "Suche nach Updates …"));

        admin.MapPost("/update/install", (InstallRequest request, IConfiguration config) =>
        {
            var status = ReadStatus();
            if (status?.Available is null || status.Available != request.Version)
                return Results.BadRequest("Diese Version ist nicht als verfügbar gemeldet – bitte zuerst „Nach Update suchen“.");
            return Trigger(config, new { action = "install", version = request.Version, requestedAt = DateTimeOffset.UtcNow }, $"Installiere {request.Version} …");
        });

        admin.MapGet("/update/status", (IConfiguration config) =>
        {
            var status = ReadStatus() ?? new UpdateStatusDto("idle", null, null, null);
            return Results.Ok(status with { Installed = InstalledVersion(config) });
        });
    }

    private static IResult Trigger(IConfiguration config, object payload, string message)
    {
        if (!Directory.Exists(IpcDir))
            return Results.Problem("Update-Helfer nicht eingerichtet (update-ipc fehlt).", statusCode: 503);
        var status = ReadStatus();
        if (status?.State == "running")
            return Results.Ok(status with { Installed = InstalledVersion(config) });
        File.WriteAllText(TriggerPath, JsonSerializer.Serialize(payload));
        return Results.Ok(new UpdateStatusDto("running", message, DateTimeOffset.UtcNow, status?.Available) { Installed = InstalledVersion(config) });
    }

    private static UpdateStatusDto? ReadStatus()
    {
        if (!File.Exists(StatusPath)) return null;
        try
        {
            // Der Helfer schreibt evtl. gerade – dann beim nächsten Abfragen.
            var json = File.ReadAllText(StatusPath);
            return JsonSerializer.Deserialize<UpdateStatusDto>(json, new JsonSerializerOptions { PropertyNameCaseInsensitive = true });
        }
        catch (IOException)
        {
            return null;
        }
        catch (JsonException)
        {
            return null;
        }
    }
}

public record InstallRequest(string Version);

/// <param name="Available">Neueste freigegebene Version im Update-Ordner (null = keine neuere / noch nicht gesucht).</param>
public record UpdateStatusDto(string State, string? Message, DateTimeOffset? At, string? Available)
{
    public string? Installed { get; init; }
}
