using System.Text.RegularExpressions;

namespace LetsPlayDarts.Api.Endpoints;

/// <summary>
/// E-42: Nur echte Tablets am Board. Ist <c>App:Key</c> gesetzt (docker\.env:
/// <c>App__Key=…</c>), bekommen nur Anfragen mit diesem Schlüssel im Header
/// <c>X-LPD-App-Key</c> ein Board und dürfen Würfe eintragen – die App „LPD
/// Turnier“ schickt ihn mit (P1-35). Ein Handy im Browser bekommt dann kein
/// Board. Ohne Schlüssel in der Einstellung prüft der Laptop nicht (Chrome-
/// Tablets nach P1-34 funktionieren weiter). Schutz gegen neugierige Gäste,
/// nicht gegen Fachleute; Lesen (Anzeige, Live-Verbindung) bleibt frei.
/// </summary>
public static partial class AppKeyGate
{
    public const string HeaderName = "X-LPD-App-Key";
    public const string RejectCode = "app_required";

    [GeneratedRegex(@"^/api/events/[0-9a-fA-F-]{36}/devices/(claim|[0-9a-fA-F-]{36}/(turns(/undo|/edit)?|games/(cancel|close)|ko-start))/?$")]
    private static partial Regex TabletWrite();

    public static bool IsTabletWrite(HttpRequest request) =>
        HttpMethods.IsPost(request.Method) && TabletWrite().IsMatch(request.Path.Value ?? "");

    public static IApplicationBuilder UseAppKeyGate(this IApplicationBuilder app)
    {
        return app.Use(async (context, next) =>
        {
            var key = context.RequestServices.GetRequiredService<IConfiguration>()["App:Key"];
            if (!string.IsNullOrWhiteSpace(key) && IsTabletWrite(context.Request)
                && context.Request.Headers[HeaderName].ToString() != key)
            {
                context.Response.StatusCode = StatusCodes.Status403Forbidden;
                await context.Response.WriteAsJsonAsync(new
                {
                    code = RejectCode,
                    message = "Nur mit der App „LPD Turnier“ – bitte die App auf dem Tablet öffnen.",
                });
                return;
            }
            await next();
        });
    }
}
