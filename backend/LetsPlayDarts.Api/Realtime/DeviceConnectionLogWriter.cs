using LetsPlayDarts.Domain.Entities;
using LetsPlayDarts.Infrastructure;
using Microsoft.EntityFrameworkCore;

namespace LetsPlayDarts.Api.Realtime;

/// <summary>
/// Schreibt das Abbruch-Protokoll der Geräteübersicht (P1-32).
///
/// - Geht ein gekoppeltes Gerät offline, entsteht ein Eintrag „getrennt“ mit
///   Event und Board, an dem es gerade hing.
/// - Meldet es sich wieder, wird der offene Eintrag abgeschlossen.
/// - Kurze Unterbrechungen unter <see cref="MinimumOutage"/> (z. B. Seite neu
///   geladen, App neu geöffnet) sind kein Abbruch und werden wieder gelöscht.
///
/// Die Zeit wird übergeben, damit die Regeln ohne Warten testbar sind.
/// </summary>
public static class DeviceConnectionLogWriter
{
    public static readonly TimeSpan MinimumOutage = TimeSpan.FromSeconds(5);

    public static async Task DeviceDisconnectedAsync(DartsDbContext db, Guid clientDeviceId, DateTime now)
    {
        // Ein Gerät kann in mehreren Events gekoppelt sein – maßgeblich ist die jüngste Kopplung.
        var device = await db.Devices
            .Where(d => d.ClientDeviceId == clientDeviceId)
            .OrderByDescending(d => d.PairedAt)
            .FirstOrDefaultAsync();
        if (device is null || device.IsExpired)
            return;

        var alreadyOpen = await db.DeviceConnectionLogs.AnyAsync(l => l.ClientDeviceId == clientDeviceId && l.ReconnectedAt == null);
        if (alreadyOpen)
            return;

        db.DeviceConnectionLogs.Add(new DeviceConnectionLog(device.EventId, device.BoardId, clientDeviceId, device.Type, now));
        await db.SaveChangesAsync();
    }

    public static async Task DeviceConnectedAsync(DartsDbContext db, Guid clientDeviceId, DateTime now)
    {
        var open = await db.DeviceConnectionLogs
            .Where(l => l.ClientDeviceId == clientDeviceId && l.ReconnectedAt == null)
            .ToListAsync();
        if (open.Count == 0)
            return;

        foreach (var entry in open)
        {
            if (now - entry.DisconnectedAt < MinimumOutage)
                db.DeviceConnectionLogs.Remove(entry);
            else
                entry.MarkReconnected(now);
        }
        await db.SaveChangesAsync();
    }
}
