using System.Collections.Concurrent;

namespace LetsPlayDarts.Api.Realtime;

/// <summary>
/// Tracks which paired devices currently have an open SignalR connection
/// ("Geräteverwaltung: ... mit Online-/Offline-Status in Echtzeit" from
/// the project plan) and their last measured round-trip time (P1-32,
/// Verbindungsqualität). In-memory only - fine for a single-server-process
/// deployment (see project plan: "ein Server-Prozess" instead of
/// multiple containers), doesn't survive a restart.
/// </summary>
public interface IDeviceOnlineTracker
{
    void MarkOnline(string connectionId, Guid clientDeviceId);

    /// <summary>
    /// Entfernt die Verbindung. Gibt die Gerätekennung zurück, wenn das Gerät
    /// damit gar keine offene Verbindung mehr hat (also jetzt offline ist).
    /// </summary>
    Guid? MarkOffline(string connectionId);

    bool IsOnline(Guid clientDeviceId);

    /// <summary>Letzte vom Gerät gemessene Antwortzeit in ms (P1-32).</summary>
    void ReportLatency(Guid clientDeviceId, int roundTripMs);

    int? GetLatency(Guid clientDeviceId);
}

public class DeviceOnlineTracker : IDeviceOnlineTracker
{
    private readonly ConcurrentDictionary<string, Guid> _connectionToDevice = new();
    private readonly ConcurrentDictionary<Guid, int> _latency = new();

    public void MarkOnline(string connectionId, Guid clientDeviceId) =>
        _connectionToDevice[connectionId] = clientDeviceId;

    public Guid? MarkOffline(string connectionId)
    {
        if (!_connectionToDevice.TryRemove(connectionId, out var deviceId))
            return null;
        if (IsOnline(deviceId))
            return null;
        _latency.TryRemove(deviceId, out _);
        return deviceId;
    }

    public bool IsOnline(Guid clientDeviceId) =>
        _connectionToDevice.Values.Contains(clientDeviceId);

    public void ReportLatency(Guid clientDeviceId, int roundTripMs)
    {
        if (roundTripMs >= 0)
            _latency[clientDeviceId] = roundTripMs;
    }

    public int? GetLatency(Guid clientDeviceId) =>
        _latency.TryGetValue(clientDeviceId, out var ms) ? ms : null;
}
