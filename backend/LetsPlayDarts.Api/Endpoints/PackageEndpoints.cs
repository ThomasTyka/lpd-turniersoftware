using System.Data.Common;
using System.IO.Compression;
using System.Text;
using System.Text.Json;
using System.Text.RegularExpressions;
using LetsPlayDarts.Api.Realtime;
using LetsPlayDarts.Domain.Enums;
using LetsPlayDarts.Infrastructure;
using Microsoft.AspNetCore.SignalR;
using Microsoft.EntityFrameworkCore;

namespace LetsPlayDarts.Api.Endpoints;

/// <summary>
/// P1-05/06 (E-12): ein Event als eine Datei (.lpdevent) bereitstellen und
/// auf jedem Laptop laden. Die Datei ist ein ZIP:
/// – manifest.json (als erster Eintrag, unkomprimiert – die Turnierleitung
///   liest daraus Name, Datum und Stand, ohne die ganze Datei zu laden),
/// – event.db: eine kleine SQLite-Datenbank nur mit diesem Event
///   (Event, Turnier, Spieler, Teams, Boards, Leinwand, K.O.-Runden; in der
///   Ergebnis-Datei (P1-07) zusätzlich alle Spiele, K.O.-Spiele und Aufnahmen),
/// – files/…: Logo (Original und aufbereitet) und Welcome-Video.
/// Geräte und Protokolle bleiben immer auf dem Laptop.
/// Beim Laden werden die Zeilen 1:1 übernommen (gleiche Kennungen), so
/// erkennt ein zweites Laden dasselbe Event und überschreibt nach Rückfrage.
/// </summary>
public static partial class PackageEndpoints
{
    public const string Format = "lpd-event";
    public const int FormatVersion = 1;
    public const string ManifestEntry = "manifest.json";
    public const string DatabaseEntry = "event.db";
    public const string FilesPrefix = "files/";
    public const long MaxPackageBytes = 2L * 1024 * 1024 * 1024;

    /// <summary>Tabellen im Paket, in Einfüge-Reihenfolge (Eltern zuerst), mit Auswahl der Zeilen.</summary>
    private static readonly (string Table, string Where)[] PackageTables =
    [
        ("Events", "upper(Id) = @id"),
        ("Tournaments", "upper(EventId) = @id"),
        ("Players", "upper(EventId) = @id"),
        ("Teams", "upper(EventId) = @id"),
        ("Boards", "upper(EventId) = @id"),
        ("LeinwandSettings", "upper(EventId) = @id"),
        ("KoRounds", "TournamentId IN (SELECT Id FROM main.Tournaments WHERE upper(EventId) = @id)"),
    ];

    /// <summary>P1-07: zusätzlich in der Ergebnis-Datei – alle Spielstände (Vorrunde, K.O., Shootouts).</summary>
    private static readonly (string Table, string Where)[] ResultTables =
    [
        ("KoGames", "TournamentId IN (SELECT Id FROM main.Tournaments WHERE upper(EventId) = @id)"),
        ("KoSlot", "KoGameId IN (SELECT Id FROM main.KoGames WHERE TournamentId IN (SELECT Id FROM main.Tournaments WHERE upper(EventId) = @id))"),
        ("Games", "TournamentId IN (SELECT Id FROM main.Tournaments WHERE upper(EventId) = @id)"),
        ("GameEntry", "GameId IN (SELECT Id FROM main.Games WHERE TournamentId IN (SELECT Id FROM main.Tournaments WHERE upper(EventId) = @id))"),
    ];

    /// <summary>Beim Laden: Tabellen in Einfüge-Reihenfolge (fehlen sie in der Datei, werden sie übersprungen).</summary>
    private static readonly (string Table, string Where)[] AllTables = [.. PackageTables, .. ResultTables];

    private static readonly JsonSerializerOptions Json = new(JsonSerializerDefaults.Web);

    public static void MapPackageEndpoints(this WebApplication app)
    {
        var events = app.MapGroup("/api/events").RequireAuthorization();

        // Exportieren: liefert die Datei und merkt sich den Stand am Event.
        // results=true (P1-07): Ergebnis-Datei mit allen Spielständen fürs Büro.
        events.MapPost("/{id:guid}/package", async (Guid id, bool? results, DartsDbContext db, IConfiguration config) =>
        {
            var ev = await db.Events.FindAsync(id);
            if (ev is null) return Results.NotFound();

            var stand = DateTime.UtcNow;
            ev.SetPackageStand(stand);
            await db.SaveChangesAsync();

            var uploadRoot = config["Storage:UploadRoot"] ?? "uploads";
            var withResults = results == true;
            var path = await CreatePackageAsync(db, id, uploadRoot, stand, withResults);
            var stream = new FileStream(path, FileMode.Open, FileAccess.Read, FileShare.Read, 1 << 16, FileOptions.DeleteOnClose);
            return Results.File(stream, "application/octet-stream", PackageFileName(ev.EventDate, ev.Name, withResults));
        });

        // Laden: Datei als Body. Gibt es das Event schon, nur mit overwrite=true (Rückfrage).
        events.MapPost("/package", async (HttpRequest http, bool? overwrite, DartsDbContext db, IConfiguration config, IHubContext<GameHub> hub) =>
        {
            var sizeFeature = http.HttpContext.Features.Get<Microsoft.AspNetCore.Http.Features.IHttpMaxRequestBodySizeFeature>();
            if (sizeFeature is { IsReadOnly: false })
                sizeFeature.MaxRequestBodySize = MaxPackageBytes;

            var tempZip = Path.Combine(Path.GetTempPath(), $"lpd-import-{Guid.NewGuid():N}.lpdevent");
            try
            {
                await using (var file = File.Create(tempZip))
                    await http.Body.CopyToAsync(file);
                return await ImportAsync(tempZip, overwrite == true, db, config["Storage:UploadRoot"] ?? "uploads", hub);
            }
            finally
            {
                TryDelete(tempZip);
            }
        }).DisableAntiforgery();
    }

    public static string PackageFileName(DateTime eventDate, string name, bool withResults = false)
    {
        var safe = UnsafeChars().Replace(name.Trim(), "-").Trim('-');
        if (safe.Length == 0) safe = "Event";
        return $"{eventDate:yyyy-MM-dd}_{safe}{(withResults ? "_Ergebnis" : "")}.lpdevent";
    }

    [GeneratedRegex(@"[^\p{L}\p{N}]+")]
    private static partial Regex UnsafeChars();

    /// <summary>Schreibt das Paket in eine temporäre Datei und gibt deren Pfad zurück.</summary>
    public static async Task<string> CreatePackageAsync(DartsDbContext db, Guid eventId, string uploadRoot, DateTime stand, bool withResults = false)
    {
        var ev = await db.Events.AsNoTracking().FirstAsync(e => e.Id == eventId);
        var playerCount = await db.Players.CountAsync(p => EF.Property<Guid>(p, "EventId") == eventId);
        var tournamentIds = await GameClosing.TournamentIdsOfEventAsync(db, eventId);
        var gameCount = withResults ? await db.Games.CountAsync(g => tournamentIds.Contains(g.TournamentId)) : 0;
        var schema = (await db.Database.GetAppliedMigrationsAsync()).LastOrDefault();

        var tempDb = Path.Combine(Path.GetTempPath(), $"lpd-export-{Guid.NewGuid():N}.db");
        var tempZip = Path.Combine(Path.GetTempPath(), $"lpd-export-{Guid.NewGuid():N}.lpdevent");
        try
        {
            // Teil-Datenbank nur mit diesem Event.
            var conn = db.Database.GetDbConnection();
            await db.Database.OpenConnectionAsync();
            try
            {
                await ExecAsync(conn, "ATTACH DATABASE @p AS pkg", ("@p", tempDb));
                try
                {
                    foreach (var (table, where) in withResults ? AllTables : PackageTables)
                        await ExecAsync(conn, $"CREATE TABLE pkg.\"{table}\" AS SELECT * FROM main.\"{table}\" WHERE {where}", ("@id", IdText(eventId)));
                }
                finally
                {
                    await ExecAsync(conn, "DETACH DATABASE pkg");
                }
            }
            finally
            {
                await db.Database.CloseConnectionAsync();
            }

            var manifest = new PackageManifest(Format, FormatVersion, ev.Id, ev.Name, ev.CustomerName, ev.EventDate, ev.Location,
                UtcTime.Of(stand), playerCount, ev.WelcomeVideoPath is not null, ev.LogoPath is not null, schema, withResults, gameCount);

            await using (var zipFile = File.Create(tempZip))
            using (var zip = new ZipArchive(zipFile, ZipArchiveMode.Create))
            {
                // Manifest zuerst und unkomprimiert: die Turnierleitung liest es direkt aus dem Dateianfang.
                var entry = zip.CreateEntry(ManifestEntry, CompressionLevel.NoCompression);
                await using (var s = entry.Open())
                    await JsonSerializer.SerializeAsync(s, manifest, Json);

                await AddFileAsync(zip, tempDb, DatabaseEntry, CompressionLevel.Optimal);
                foreach (var rel in new[] { ev.LogoPath, ev.LogoDisplayPath, ev.WelcomeVideoPath })
                {
                    if (rel is null) continue;
                    var full = Path.Combine(uploadRoot, rel);
                    if (File.Exists(full))
                        await AddFileAsync(zip, full, FilesPrefix + rel.Replace('\\', '/'), CompressionLevel.NoCompression);
                }
            }
            return tempZip;
        }
        catch
        {
            TryDelete(tempZip);
            throw;
        }
        finally
        {
            SqliteCleanup();
            TryDelete(tempDb);
        }
    }

    private static async Task<IResult> ImportAsync(string zipPath, bool overwrite, DartsDbContext db, string uploadRoot, IHubContext<GameHub> hub)
    {
        PackageManifest? manifest;
        var tempDb = Path.Combine(Path.GetTempPath(), $"lpd-import-{Guid.NewGuid():N}.db");
        try
        {
            using var zip = OpenZip(zipPath);
            if (zip is null) return Results.BadRequest("Das ist keine Event-Datei.");
            var manifestEntry = zip.GetEntry(ManifestEntry);
            var dbEntry = zip.GetEntry(DatabaseEntry);
            if (manifestEntry is null || dbEntry is null) return Results.BadRequest("Das ist keine Event-Datei.");
            await using (var s = manifestEntry.Open())
                manifest = await JsonSerializer.DeserializeAsync<PackageManifest>(s, Json);
            if (manifest is null || manifest.Format != Format) return Results.BadRequest("Das ist keine Event-Datei.");
            if (manifest.FormatVersion > FormatVersion)
                return Results.BadRequest("Die Datei stammt aus einer neueren Version der Turniersoftware. Bitte erst das Update einspielen.");

            var existing = await db.Events.AsNoTracking().FirstOrDefaultAsync(e => e.Id == manifest.EventId);
            if (existing is not null && !overwrite)
            {
                var tournamentIds = await GameClosing.TournamentIdsOfEventAsync(db, existing.Id);
                var games = await db.Games.CountAsync(g => tournamentIds.Contains(g.TournamentId));
                return Results.Conflict(new PackageConflictDto(existing.Id, existing.Name, UtcTime.Of(existing.PackageStand), manifest.ExportedAt, games, manifest.WithResults, manifest.GameCount));
            }

            dbEntry.ExtractToFile(tempDb, overwrite: true);

            // Dateien zuerst ablegen (neue Dateinamen kollidieren nicht mit laufenden).
            foreach (var entry in zip.Entries.Where(e => e.FullName.StartsWith(FilesPrefix, StringComparison.Ordinal) && e.Length > 0))
            {
                var rel = entry.FullName[FilesPrefix.Length..];
                var target = Path.GetFullPath(Path.Combine(uploadRoot, rel));
                if (!target.StartsWith(Path.GetFullPath(uploadRoot), StringComparison.Ordinal)) continue;
                Directory.CreateDirectory(Path.GetDirectoryName(target)!);
                if (!File.Exists(target) || new FileInfo(target).Length != entry.Length)
                    entry.ExtractToFile(target, overwrite: true);
            }

            string?[] oldFiles = existing is null ? [] : [existing.LogoPath, existing.LogoDisplayPath, existing.WelcomeVideoPath];
            var keepStatus = existing?.Status ?? EventStatus.Draft;

            var conn = db.Database.GetDbConnection();
            await db.Database.OpenConnectionAsync();
            try
            {
                await ExecAsync(conn, "ATTACH DATABASE @p AS pkg", ("@p", tempDb));
                try
                {
                    await using var tx = await conn.BeginTransactionAsync();
                    var id = IdText(manifest.EventId);
                    if (existing is not null)
                        await DeleteEventRowsAsync(conn, tx, id);
                    foreach (var (table, _) in AllTables)
                    {
                        var columns = (await ColumnsAsync(conn, tx, "main", table)).Intersect(await ColumnsAsync(conn, tx, "pkg", table)).ToList();
                        if (columns.Count == 0) continue;
                        var list = string.Join(", ", columns.Select(c => $"\"{c}\""));
                        await ExecAsync(conn, $"INSERT INTO main.\"{table}\" ({list}) SELECT {list} FROM pkg.\"{table}\"", tx);
                    }
                    // Status bleibt wie auf diesem Laptop (neu geladen: in Vorbereitung); Stand = Stand der Datei.
                    await ExecAsync(conn, "UPDATE main.Events SET Status = @s, PackageStand = @stand WHERE upper(Id) = @id", tx,
                        ("@s", (int)keepStatus), ("@stand", manifest.ExportedAt.ToUniversalTime().ToString("yyyy-MM-dd HH:mm:ss.FFFFFFF")), ("@id", id));
                    await tx.CommitAsync();
                }
                finally
                {
                    await ExecAsync(conn, "DETACH DATABASE pkg");
                }
            }
            catch (DbException ex)
            {
                return Results.BadRequest($"Die Event-Datei passt nicht zu dieser Version der Turniersoftware ({ex.Message}).");
            }
            finally
            {
                await db.Database.CloseConnectionAsync();
            }

            // Alte, nicht mehr benutzte Dateien entfernen (z. B. ersetztes Welcome-Video).
            var loaded = await db.Events.AsNoTracking().FirstAsync(e => e.Id == manifest.EventId);
            var nowUsed = new[] { loaded.LogoPath, loaded.LogoDisplayPath, loaded.WelcomeVideoPath };
            foreach (var old in oldFiles.Where(f => f is not null && !nowUsed.Contains(f)))
                TryDelete(Path.Combine(uploadRoot, old!));

            await hub.Clients.Group(GameHub.LeinwandGroupName(loaded.Id)).SendAsync("brandingUpdated");
            return Results.Ok(new PackageImportResultDto(loaded.Id, loaded.Name, UtcTime.Of(loaded.PackageStand), existing is not null));
        }
        finally
        {
            SqliteCleanup();
            TryDelete(tempDb);
        }
    }

    /// <summary>Alle Zeilen des Events entfernen (Spiele inklusive) – Geräte und Protokolle bleiben.</summary>
    private static async Task DeleteEventRowsAsync(DbConnection conn, DbTransaction tx, string id)
    {
        const string tournaments = "(SELECT Id FROM main.Tournaments WHERE upper(EventId) = @id)";
        const string games = $"(SELECT Id FROM main.Games WHERE TournamentId IN {tournaments})";
        const string koGames = $"(SELECT Id FROM main.KoGames WHERE TournamentId IN {tournaments})";
        string[] statements =
        [
            $"DELETE FROM main.TurnSubmissions WHERE GameId IN {games}",
            $"DELETE FROM main.GameEntry WHERE GameId IN {games}",
            $"DELETE FROM main.Games WHERE TournamentId IN {tournaments}",
            $"DELETE FROM main.KoSlot WHERE KoGameId IN {koGames}",
            $"DELETE FROM main.KoGames WHERE TournamentId IN {tournaments}",
            $"DELETE FROM main.KoRounds WHERE TournamentId IN {tournaments}",
            "DELETE FROM main.LeinwandSettings WHERE upper(EventId) = @id",
            "DELETE FROM main.Players WHERE upper(EventId) = @id",
            "DELETE FROM main.Teams WHERE upper(EventId) = @id",
            "DELETE FROM main.Boards WHERE upper(EventId) = @id",
            "DELETE FROM main.Tournaments WHERE upper(EventId) = @id",
            "DELETE FROM main.Events WHERE upper(Id) = @id",
        ];
        foreach (var sql in statements)
            await ExecAsync(conn, sql, tx, ("@id", id));
    }

    private static async Task<List<string>> ColumnsAsync(DbConnection conn, DbTransaction tx, string schema, string table)
    {
        await using var cmd = conn.CreateCommand();
        cmd.Transaction = tx;
        cmd.CommandText = $"PRAGMA {schema}.table_info(\"{table}\")";
        var result = new List<string>();
        await using var reader = await cmd.ExecuteReaderAsync();
        while (await reader.ReadAsync())
            result.Add(reader.GetString(1));
        return result;
    }

    private static Task ExecAsync(DbConnection conn, string sql, params (string Name, object Value)[] parameters) =>
        ExecAsync(conn, sql, null, parameters);

    private static async Task ExecAsync(DbConnection conn, string sql, DbTransaction? tx, params (string Name, object Value)[] parameters)
    {
        await using var cmd = conn.CreateCommand();
        cmd.Transaction = tx;
        cmd.CommandText = sql;
        foreach (var (name, value) in parameters)
        {
            var p = cmd.CreateParameter();
            p.ParameterName = name;
            p.Value = value;
            cmd.Parameters.Add(p);
        }
        await cmd.ExecuteNonQueryAsync();
    }

    /// <summary>Kennung so, wie EF Core sie in SQLite ablegt (Text, Großbuchstaben).</summary>
    private static string IdText(Guid id) => id.ToString().ToUpperInvariant();

    private static async Task AddFileAsync(ZipArchive zip, string path, string entryName, CompressionLevel level)
    {
        var entry = zip.CreateEntry(entryName, level);
        await using var target = entry.Open();
        await using var source = File.OpenRead(path);
        await source.CopyToAsync(target);
    }

    private static ZipArchive? OpenZip(string path)
    {
        try { return ZipFile.OpenRead(path); }
        catch (InvalidDataException) { return null; }
    }

    /// <summary>SQLite hält Dateien im Verbindungspool offen – vor dem Löschen freigeben.</summary>
    private static void SqliteCleanup() => Microsoft.Data.Sqlite.SqliteConnection.ClearAllPools();

    private static void TryDelete(string path)
    {
        try { if (File.Exists(path)) File.Delete(path); } catch (IOException) { } catch (UnauthorizedAccessException) { }
    }
}

public record PackageManifest(
    string Format,
    int FormatVersion,
    Guid EventId,
    string Name,
    string CustomerName,
    DateTime EventDate,
    string Location,
    DateTime ExportedAt,
    int PlayerCount,
    bool HasWelcomeVideo,
    bool HasLogo,
    string? Schema,
    bool WithResults = false,
    int GameCount = 0);

/// <param name="GameCount">Spiele, die auf diesem Laptop schon zum Event gehören (beim Überschreiben ersetzt).</param>
/// <param name="FileWithResults">Ergebnis-Datei: bringt <paramref name="FileGameCount"/> Spiele mit.</param>
public record PackageConflictDto(Guid EventId, string Name, DateTime? ExistingStand, DateTime FileStand, int GameCount, bool FileWithResults = false, int FileGameCount = 0);

public record PackageImportResultDto(Guid EventId, string Name, DateTime? Stand, bool Replaced);
