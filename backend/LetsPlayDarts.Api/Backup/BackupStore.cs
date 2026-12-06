using System.Globalization;
using System.Text.Json;
using LetsPlayDarts.Infrastructure;
using Microsoft.Data.Sqlite;
using Microsoft.EntityFrameworkCore;

namespace LetsPlayDarts.Api.Backup;

/// <summary>
/// P1-08 (E-11, E-44): Sicherung der Datenbank. Die Software legt nach
/// Änderungen (höchstens alle 30 s) einen Stand in &lt;Datenordner&gt;/backup
/// ab (SQLite-Backup, auch während des Betriebs konsistent) und behält die
/// letzten 10. Auf den Stick L: kopiert scripts/backup-stick.ps1 unter
/// Windows – Docker bindet den Stick bewusst nicht ein (fehlt L:, würde die
/// Software sonst nicht starten). Das Skript meldet sich über stick.json
/// zurück und legt für „Backup laden“ restore.db hier ab.
/// </summary>
public sealed class BackupStore(string connectionString, string backupDir)
{
    public const int KeepSnapshots = 10;
    public const string SnapshotPrefix = "darts-";
    public const string StickStatusFile = "stick.json";
    public const string RestoreRequestFile = "restore-request.json";
    public const string RestoreFile = "restore.db";

    private static readonly JsonSerializerOptions Json = new(JsonSerializerDefaults.Web) { WriteIndented = true };
    private readonly object _gate = new();

    public string BackupDir { get; } = backupDir;
    public DateTime? LastSnapshotAt { get; private set; }
    public RestoreState Restore { get; private set; } = new("idle", null, null);
    private DateTime _lastSourceChange = DateTime.MinValue;

    public static BackupStore FromConfiguration(IConfiguration config)
    {
        var cs = config.GetConnectionString("DartsDb") ?? "Data Source=darts.db";
        var dbPath = Path.GetFullPath(new SqliteConnectionStringBuilder(cs).DataSource);
        var dir = config["Backup:Directory"] ?? Path.Combine(Path.GetDirectoryName(dbPath)!, "backup");
        return new BackupStore(cs, dir);
    }

    private string DbPath => Path.GetFullPath(new SqliteConnectionStringBuilder(connectionString).DataSource);

    /// <summary>Letzte Änderung der Datenbank (Hauptdatei oder WAL).</summary>
    private DateTime SourceChangedAt()
    {
        var times = new[] { DbPath, DbPath + "-wal" }.Where(File.Exists).Select(File.GetLastWriteTimeUtc);
        return times.DefaultIfEmpty(DateTime.MinValue).Max();
    }

    /// <summary>Stand ablegen, wenn sich seit dem letzten etwas geändert hat (oder <paramref name="force"/>).</summary>
    public bool SnapshotIfChanged(bool force = false)
    {
        lock (_gate)
        {
            var changed = SourceChangedAt();
            if (!force && LastSnapshotAt is not null && changed <= _lastSourceChange) return false;
            Directory.CreateDirectory(BackupDir);
            var now = DateTime.UtcNow;
            var name = $"{SnapshotPrefix}{now:yyyyMMdd-HHmmss}.db";
            var target = Path.Combine(BackupDir, name);
            var temp = target + ".tmp";
            using (var source = new SqliteConnection(connectionString))
            using (var dest = new SqliteConnection($"Data Source={temp};Pooling=False"))
            {
                source.Open();
                dest.Open();
                source.BackupDatabase(dest);
                // Eine einzelne Datei ohne -wal/-shm (die Hauptdatenbank läuft im WAL-Modus).
                using var mode = dest.CreateCommand();
                mode.CommandText = "PRAGMA journal_mode=DELETE";
                mode.ExecuteNonQuery();
            }
            File.Move(temp, target, overwrite: true);
            _lastSourceChange = changed;
            LastSnapshotAt = now;
            Prune();
            return true;
        }
    }

    private void Prune()
    {
        foreach (var old in Snapshots().Skip(KeepSnapshots))
            TryDelete(old.FullName);
    }

    /// <summary>Abgelegte Stände, neuester zuerst.</summary>
    public IEnumerable<FileInfo> Snapshots() =>
        Directory.Exists(BackupDir)
            ? new DirectoryInfo(BackupDir).GetFiles($"{SnapshotPrefix}*.db").OrderByDescending(f => f.Name)
            : [];

    /// <summary>Beim Start: Zeitpunkt des letzten Stands übernehmen.</summary>
    public void LoadLast()
    {
        var newest = Snapshots().FirstOrDefault();
        if (newest is not null && TryParseSnapshotTime(newest.Name, out var at)) LastSnapshotAt = at;
    }

    public static bool TryParseSnapshotTime(string fileName, out DateTime at) =>
        DateTime.TryParseExact(Path.GetFileNameWithoutExtension(fileName).Replace(SnapshotPrefix, ""), "yyyyMMdd-HHmmss",
            CultureInfo.InvariantCulture, DateTimeStyles.AssumeUniversal | DateTimeStyles.AdjustToUniversal, out at);

    // ---- Stick (Meldung des Windows-Skripts) ----

    public StickStatus? ReadStick()
    {
        var path = Path.Combine(BackupDir, StickStatusFile);
        if (!File.Exists(path)) return null;
        try
        {
            using var s = new FileStream(path, FileMode.Open, FileAccess.Read, FileShare.ReadWrite | FileShare.Delete);
            return JsonSerializer.Deserialize<StickStatus>(s, Json);
        }
        catch (Exception ex) when (ex is IOException or JsonException)
        {
            return null;
        }
    }

    // ---- Backup laden ----

    /// <summary>Auftrag ans Windows-Skript: diesen Stand vom Stick holen (Dateien + Datenbank).</summary>
    public void RequestRestore(string computer, string file)
    {
        Directory.CreateDirectory(BackupDir);
        TryDelete(Path.Combine(BackupDir, RestoreFile));
        File.WriteAllText(Path.Combine(BackupDir, RestoreRequestFile), JsonSerializer.Serialize(new { computer, file, at = DateTime.UtcNow }, Json));
        Restore = new RestoreState("waiting", DateTime.UtcNow, $"Hole den Stand von „{computer}“ vom Stick …");
    }

    /// <summary>
    /// Liegt restore.db bereit (vom Skript kopiert), ersetzt sie die laufende
    /// Datenbank (SQLite-Backup in die offene Datenbank, danach Migrationen).
    /// </summary>
    public async Task<bool> RestoreIfReadyAsync(IServiceProvider services, CancellationToken ct)
    {
        var file = Path.Combine(BackupDir, RestoreFile);
        if (!File.Exists(file)) return false;
        try
        {
            lock (_gate)
            {
                using (var source = new SqliteConnection($"Data Source={file};Mode=ReadOnly;Pooling=False"))
                using (var dest = new SqliteConnection(connectionString))
                {
                    source.Open();
                    dest.Open();
                    using (var check = source.CreateCommand())
                    {
                        check.CommandText = "PRAGMA integrity_check";
                        if (check.ExecuteScalar() as string != "ok") throw new InvalidDataException("Der Stand auf dem Stick ist beschädigt.");
                    }
                    source.BackupDatabase(dest);
                }
                SqliteConnection.ClearAllPools();
            }
            using (var scope = services.CreateScope())
                await scope.ServiceProvider.GetRequiredService<DartsDbContext>().Database.MigrateAsync(ct);
            Restore = new RestoreState("done", DateTime.UtcNow, "Backup geladen.");
            SnapshotIfChanged(force: true);
        }
        catch (Exception ex) when (ex is SqliteException or InvalidDataException or IOException)
        {
            Restore = new RestoreState("error", DateTime.UtcNow, $"Backup laden fehlgeschlagen: {ex.Message}");
        }
        finally
        {
            TryDelete(file);
            TryDelete(file + "-wal");
            TryDelete(file + "-shm");
        }
        return true;
    }

    /// <summary>Wartet der Auftrag zu lange, läuft das Windows-Skript vermutlich nicht.</summary>
    public void CheckRestoreTimeout(TimeSpan limit)
    {
        if (Restore.State == "waiting" && Restore.At is { } at && DateTime.UtcNow - at > limit)
        {
            TryDelete(Path.Combine(BackupDir, RestoreRequestFile));
            Restore = new RestoreState("error", DateTime.UtcNow, "Keine Antwort vom Backup-Helfer – läuft er, und steckt der Stick?");
        }
    }

    private static void TryDelete(string path)
    {
        try { if (File.Exists(path)) File.Delete(path); } catch (IOException) { } catch (UnauthorizedAccessException) { }
    }
}

public record RestoreState(string State, DateTime? At, string? Message);

/// <summary>stick.json, geschrieben von scripts/backup-stick.ps1.</summary>
public record StickStatus(string State, DateTime? At, DateTime? LastCopyAt, string? Drive, string? Computer, string? Message, List<StickBackup>? Available);

/// <summary>Ein Stand auf dem Stick (Ordner je Rechner).</summary>
public record StickBackup(string Computer, string File, DateTime At, long Size);
