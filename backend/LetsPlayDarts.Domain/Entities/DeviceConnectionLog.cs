using LetsPlayDarts.Domain.Enums;

namespace LetsPlayDarts.Domain.Entities;

/// <summary>
/// Ein Verbindungsabbruch eines gekoppelten Geräts (P1-32, Geräteübersicht):
/// wann es getrennt wurde und – sobald es sich wieder meldet – wann es wieder
/// da war. Ein Eintrag ohne <see cref="ReconnectedAt"/> heißt „seitdem offline“.
/// Board und Event werden beim Abbruch festgehalten, damit das Protokoll auch
/// dann noch stimmt, wenn das Gerät später an ein anderes Board wechselt.
/// </summary>
public class DeviceConnectionLog
{
    public Guid Id { get; private set; }

    public Guid EventId { get; private set; }

    public Guid BoardId { get; private set; }

    public Guid ClientDeviceId { get; private set; }

    public DeviceType Type { get; private set; }

    public DateTime DisconnectedAt { get; private set; }

    public DateTime? ReconnectedAt { get; private set; }

    /// <summary>
    /// Die Turnierleitung hat die Technik-Meldung zu diesem Abbruch quittiert
    /// (P3-10) – sie läuft dann nicht mehr auf den Tablets, auch wenn das Gerät
    /// noch offline ist.
    /// </summary>
    public DateTime? AcknowledgedAt { get; private set; }

    public void Acknowledge(DateTime at) => AcknowledgedAt ??= at;

    private DeviceConnectionLog()
    {
    }

    public DeviceConnectionLog(Guid eventId, Guid boardId, Guid clientDeviceId, DeviceType type, DateTime disconnectedAt)
    {
        Id = Guid.NewGuid();
        EventId = eventId;
        BoardId = boardId;
        ClientDeviceId = clientDeviceId;
        Type = type;
        DisconnectedAt = disconnectedAt;
    }

    public void MarkReconnected(DateTime reconnectedAt) => ReconnectedAt = reconnectedAt;
}
