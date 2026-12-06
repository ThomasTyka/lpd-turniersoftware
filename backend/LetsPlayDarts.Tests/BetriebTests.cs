using System.Net;
using System.Net.Http.Headers;
using System.Net.Http.Json;
using System.Text;
using System.Text.Json;

namespace LetsPlayDarts.Tests;

/// <summary>Betriebsteil: P1-04 Umschalten mit Rückfrage (E-52); P1-05/06 Event-Datei exportieren und laden (E-12).</summary>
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

    private static ByteArrayContent Bytes(byte[] b, string type) => new(b) { Headers = { ContentType = new MediaTypeHeaderValue(type) } };

    private async Task<byte[]> ExportAsync(Guid id)
    {
        var r = await Regie().PostAsync($"/api/events/{id}/package", null);
        r.EnsureSuccessStatusCode();
        Assert.EndsWith(".lpdevent", r.Content.Headers.ContentDisposition?.FileNameStar ?? r.Content.Headers.ContentDisposition?.FileName?.Trim('"'));
        return await r.Content.ReadAsByteArrayAsync();
    }

    private Task<HttpResponseMessage> ImportAsync(byte[] file, bool overwrite = false) =>
        Regie().PostAsync($"/api/events/package{(overwrite ? "?overwrite=true" : "")}", Bytes(file, "application/octet-stream"));

    private async Task<JsonElement> DetailAsync(Guid id) => await Regie().GetFromJsonAsync<JsonElement>($"/api/events/{id}");

    [Fact]
    public async Task Event_Datei_exportieren_und_laden_mit_Rueckfrage_beim_Ueberschreiben()
    {
        var id = await CreateEventAsync("Korsing Cup");
        await Regie().PostAsJsonAsync($"/api/events/{id}/players/import-rows", new
        {
            rows = new object[]
            {
                new { line = 2, firstName = "Anna", lastName = "Berg", team = "Team Nord" },
                new { line = 3, firstName = "Ben", lastName = "Kraus", team = "Team Nord" },
            },
        });
        var video = Enumerable.Range(0, 7000).Select(i => (byte)(i % 249)).ToArray();
        Assert.Equal(HttpStatusCode.OK, (await Regie().PutAsync($"/api/events/{id}/welcome-video", Bytes(video, "video/mp4"))).StatusCode);
        Assert.Equal(HttpStatusCode.OK, (await SetStatus(id, "Active", confirm: true)).StatusCode);

        var file = await ExportAsync(id);

        // Manifest steht unkomprimiert am Dateianfang (die Turnierleitung liest es ohne ZIP-Bibliothek).
        Assert.Equal(0x04034b50u, BitConverter.ToUInt32(file, 0));
        Assert.Equal(0, BitConverter.ToUInt16(file, 8));
        var nameLen = BitConverter.ToUInt16(file, 26);
        var extraLen = BitConverter.ToUInt16(file, 28);
        var size = (int)BitConverter.ToUInt32(file, 18);
        Assert.Equal("manifest.json", Encoding.UTF8.GetString(file, 30, nameLen));
        var manifest = JsonDocument.Parse(file.AsMemory(30 + nameLen + extraLen, size)).RootElement;
        Assert.Equal("lpd-event", manifest.GetProperty("format").GetString());
        Assert.Equal(id, manifest.GetProperty("eventId").GetGuid());
        Assert.Equal(2, manifest.GetProperty("playerCount").GetInt32());
        Assert.True(manifest.GetProperty("hasWelcomeVideo").GetBoolean());

        // Gleiches Event schon da: Rückfrage (409) mit Namen und Zahl der Spiele.
        var conflict = await ImportAsync(file);
        Assert.Equal(HttpStatusCode.Conflict, conflict.StatusCode);
        var c = await conflict.Content.ReadFromJsonAsync<JsonElement>();
        Assert.Equal("Korsing Cup", c.GetProperty("name").GetString());
        Assert.Equal(0, c.GetProperty("gameCount").GetInt32());

        // Am Laptop geändert (Nachmeldung entfernt etc.) → Überschreiben stellt den Stand der Datei her.
        await Regie().PutAsJsonAsync($"/api/events/{id}", new { name = "Umbenannt", customerName = "Kunde", eventDate = "2026-12-05T00:00:00", location = "Halle", plannedBoardCount = 2 });
        var replaced = await ImportAsync(file, overwrite: true);
        Assert.Equal(HttpStatusCode.OK, replaced.StatusCode);
        var detail = await DetailAsync(id);
        Assert.Equal("Korsing Cup", detail.GetProperty("name").GetString());
        Assert.Equal("Active", detail.GetProperty("status").GetString()); // Status bleibt wie auf diesem Laptop
        Assert.Equal(2, detail.GetProperty("players").GetArrayLength());
        Assert.Equal(2, detail.GetProperty("boards").GetArrayLength());
        Assert.Single(detail.GetProperty("tournaments").EnumerateArray());

        // Auf einem anderen Laptop (hier: Event gelöscht) → neu geladen, in Vorbereitung, mit Video und Stand.
        Assert.Equal(HttpStatusCode.NoContent, (await Regie().DeleteAsync($"/api/events/{id}")).StatusCode);
        var fresh = await ImportAsync(file);
        Assert.Equal(HttpStatusCode.OK, fresh.StatusCode);
        detail = await DetailAsync(id);
        Assert.Equal("Draft", detail.GetProperty("status").GetString());
        Assert.Equal(2, detail.GetProperty("players").GetArrayLength());
        Assert.Equal(JsonValueKind.String, detail.GetProperty("packageStand").ValueKind);
        Assert.Equal(video, await app.CreateClient().GetByteArrayAsync($"/api/events/{id}/welcome-video"));

        // Keine Event-Datei → verständliche Ablehnung.
        Assert.Equal(HttpStatusCode.BadRequest, (await ImportAsync(Encoding.UTF8.GetBytes("kein zip"))).StatusCode);
    }
}
