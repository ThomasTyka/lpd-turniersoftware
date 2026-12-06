using System.Net;
using System.Net.Http.Headers;
using System.Net.Http.Json;
using System.Text.Json;

namespace LetsPlayDarts.Tests;

/// <summary>Betriebsteil: P1-04 genau ein aktives Event, Umschalten nur mit Rückfrage, altes ins Archiv (E-52).</summary>
public class BetriebTests(TestApp app) : IClassFixture<TestApp>
{
    private HttpClient Regie()
    {
        var c = app.CreateClient();
        c.DefaultRequestHeaders.Authorization = new AuthenticationHeaderValue("Bearer", app.CreateToken());
        return c;
    }

    private async Task<Guid> CreateEventAsync(string name)
    {
        var r = await Regie().PostAsJsonAsync("/api/events", new { name, customerName = "Kunde", eventDate = "2026-12-05T00:00:00", location = "Halle", plannedBoardCount = 2 });
        r.EnsureSuccessStatusCode();
        return (await r.Content.ReadFromJsonAsync<JsonElement>()).GetProperty("id").GetGuid();
    }

    private async Task<string> StatusAsync(Guid id) =>
        (await Regie().GetFromJsonAsync<JsonElement>($"/api/events/{id}")).GetProperty("status").GetString()!;

    private Task<HttpResponseMessage> SetStatus(Guid id, string status, bool confirm = false) =>
        Regie().PutAsJsonAsync($"/api/events/{id}/status", new { status, confirmSwitch = confirm });

    [Fact]
    public async Task Umschalten_nur_mit_Bestaetigung_altes_Event_ins_Archiv()
    {
        var a = await CreateEventAsync("Event A");
        var b = await CreateEventAsync("Event B");

        // Erstes Event aktivieren: kein anderes aktiv, keine Rückfrage nötig.
        Assert.Equal(HttpStatusCode.OK, (await SetStatus(a, "Active")).StatusCode);

        // Zweites ohne Bestätigung: abgelehnt, nichts geändert, Name des aktiven Events in der Antwort.
        var refused = await SetStatus(b, "Active");
        Assert.Equal(HttpStatusCode.Conflict, refused.StatusCode);
        var body = await refused.Content.ReadFromJsonAsync<JsonElement>();
        Assert.Equal(a, body.GetProperty("activeEventId").GetGuid());
        Assert.Equal("Event A", body.GetProperty("activeEventName").GetString());
        Assert.Equal("Active", await StatusAsync(a));
        Assert.Equal("Draft", await StatusAsync(b));

        // Mit Bestätigung: B aktiv, A im Archiv.
        Assert.Equal(HttpStatusCode.OK, (await SetStatus(b, "Active", confirm: true)).StatusCode);
        Assert.Equal("Active", await StatusAsync(b));
        Assert.Equal("Archived", await StatusAsync(a));

        var current = await app.CreateClient().GetFromJsonAsync<JsonElement>("/api/events/current");
        Assert.Equal(b, current.GetProperty("id").GetGuid());

        // Archiviertes Event wieder aktivieren: wieder mit Rückfrage.
        Assert.Equal(HttpStatusCode.Conflict, (await SetStatus(a, "Active")).StatusCode);
        Assert.Equal(HttpStatusCode.OK, (await SetStatus(a, "Active", confirm: true)).StatusCode);
        Assert.Equal("Archived", await StatusAsync(b));

        // Andere Statuswechsel und erneutes Aktivieren des aktiven Events brauchen keine Rückfrage.
        Assert.Equal(HttpStatusCode.OK, (await SetStatus(a, "Active")).StatusCode);
        Assert.Equal(HttpStatusCode.OK, (await SetStatus(b, "Draft")).StatusCode);
        Assert.Equal(HttpStatusCode.OK, (await SetStatus(a, "Archived")).StatusCode);
    }
}
