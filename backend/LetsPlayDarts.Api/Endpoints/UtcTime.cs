namespace LetsPlayDarts.Api.Endpoints;

/// <summary>
/// SQLite gibt Zeitpunkte ohne Zeitzone zurück („Unspecified“). Gespeichert
/// werden sie aber als UTC (DateTime.UtcNow). Ohne Kennzeichnung liest der
/// Browser sie als Ortszeit – Uhrzeiten wären eine Stunde falsch und ein
/// Countdown schon abgelaufen. Darum vor dem Ausliefern als UTC markieren
/// (Paket 1c Geräteprotokoll, Paket 3 Laufzeile/Durchsage).
/// </summary>
public static class UtcTime
{
    public static DateTime Of(DateTime value) =>
        value.Kind == DateTimeKind.Utc ? value : DateTime.SpecifyKind(value, DateTimeKind.Utc);

    public static DateTime? Of(DateTime? value) => value is { } v ? Of(v) : null;
}
