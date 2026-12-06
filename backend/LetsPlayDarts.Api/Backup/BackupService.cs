namespace LetsPlayDarts.Api.Backup;

/// <summary>
/// P1-08: prüft alle 5 s – liegt ein Stand zum Laden bereit, wird er
/// übernommen; sonst wird nach Änderungen gesichert, höchstens alle 30 s.
/// </summary>
public sealed class BackupService(BackupStore store, IServiceProvider services, IConfiguration config, ILogger<BackupService> log) : BackgroundService
{
    protected override async Task ExecuteAsync(CancellationToken stoppingToken)
    {
        if (config.GetValue("Backup:Enabled", true) is false) return;
        var minInterval = TimeSpan.FromSeconds(config.GetValue("Backup:MinIntervalSeconds", 30));
        store.LoadLast();

        while (!stoppingToken.IsCancellationRequested)
        {
            try
            {
                if (!await store.RestoreIfReadyAsync(services, stoppingToken))
                {
                    store.CheckRestoreTimeout(TimeSpan.FromSeconds(60));
                    if (store.LastSnapshotAt is null || DateTime.UtcNow - store.LastSnapshotAt >= minInterval)
                        store.SnapshotIfChanged();
                }
            }
            catch (Exception ex) when (ex is not OperationCanceledException)
            {
                log.LogWarning(ex, "Sicherung fehlgeschlagen");
            }
            await Task.Delay(TimeSpan.FromSeconds(5), stoppingToken).ContinueWith(_ => { });
        }
    }
}
