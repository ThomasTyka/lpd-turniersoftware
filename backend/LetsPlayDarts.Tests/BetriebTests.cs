using System.Net;
using System.Net.Http.Headers;
using System.Net.Http.Json;
using System.Text;
using System.Text.Json;
using LetsPlayDarts.Api.Backup;
using Microsoft.AspNetCore.Hosting;
using Microsoft.Extensions.DependencyInjection;

namespace LetsPlayDarts.Tests;

/// <summary>Betriebsteil: P1-04 Umschalten mit Rückfrage (E-52); P1-05/06 Event-Datei (E-12); P1-08 Backup und Backup laden; E-42 App-Schlüssel.</summary>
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

    [Fact]
    public async Task Backup_sichert_behaelt_zehn_und_laedt_einen_Stand_zurueck()
    {
        var store = app.Services.GetRequiredService<BackupStore>();
        var before = await CreateEventAsync("Vor der Sicherung");

        // Alte Stände (künstlich) – nach der nächsten Sicherung bleiben nur 10.
        Directory.CreateDirectory(store.BackupDir);
        for (var i = 0; i < 12; i++)
            File.WriteAllText(Path.Combine(store.BackupDir, $"darts-2020010{i % 10}-0000{i:00}.db"), "alt");
        Assert.True(store.SnapshotIfChanged(force: true));
        Assert.Equal(10, store.Snapshots().Count());
        var snapshot = store.Snapshots().First();
        Assert.NotNull(store.LastSnapshotAt);
        Assert.False(store.SnapshotIfChanged()); // nichts geändert → kein neuer Stand

        // Danach geändert – „Backup laden“ stellt den gesicherten Stand her.
        var after = await CreateEventAsync("Nach der Sicherung");
        File.Copy(snapshot.FullName, Path.Combine(store.BackupDir, BackupStore.RestoreFile));
        Assert.True(await store.RestoreIfReadyAsync(app.Services, CancellationToken.None));
        Assert.Equal("done", store.Restore.State);
        Assert.False(File.Exists(Path.Combine(store.BackupDir, BackupStore.RestoreFile)));
        var ids = (await Regie().GetFromJsonAsync<JsonElement>("/api/events")).EnumerateArray().Select(e => e.GetProperty("id").GetGuid()).ToList();
        Assert.Contains(before, ids);
        Assert.DoesNotContain(after, ids);

        // Beschädigter Stand wird abgelehnt, die Daten bleiben.
        File.WriteAllText(Path.Combine(store.BackupDir, BackupStore.RestoreFile), "kaputt");
        Assert.True(await store.RestoreIfReadyAsync(app.Services, CancellationToken.None));
        Assert.Equal("error", store.Restore.State);
        Assert.Contains(before, (await Regie().GetFromJsonAsync<JsonElement>("/api/events")).EnumerateArray().Select(e => e.GetProperty("id").GetGuid()));
    }

    [Fact]
    public async Task Backup_Stand_und_Auftrag_an_den_Stick_Helfer()
    {
        var store = app.Services.GetRequiredService<BackupStore>();
        await CreateEventAsync("Backup-Status");
        store.SnapshotIfChanged(force: true);

        // Ohne Helfer: rot.
        File.Delete(Path.Combine(store.BackupDir, BackupStore.StickStatusFile));
        var status = await Regie().GetFromJsonAsync<JsonElement>("/api/backup");
        Assert.False(status.GetProperty("stickOk").GetBoolean());

        // Helfer meldet: Stick steckt, neuester Stand kopiert, Stand eines anderen Laptops vorhanden.
        var now = DateTime.UtcNow;
        File.WriteAllText(Path.Combine(store.BackupDir, BackupStore.StickStatusFile), JsonSerializer.Serialize(new
        {
            state = "ok", at = now, lastCopyAt = now.AddSeconds(1), drive = "L:", computer = "ERSATZ", message = "Backup auf Stick L:",
            available = new[] { new { computer = "EVENT-1", file = "darts-20261206-214300.db", at = now.AddMinutes(-1), size = 4096 } },
        }));
        status = await Regie().GetFromJsonAsync<JsonElement>("/api/backup");
        Assert.True(status.GetProperty("stickOk").GetBoolean());
        Assert.Equal("EVENT-1", status.GetProperty("available")[0].GetProperty("computer").GetString());

        // Helfer zu lange still → rot.
        File.WriteAllText(Path.Combine(store.BackupDir, BackupStore.StickStatusFile), JsonSerializer.Serialize(new { state = "ok", at = now.AddMinutes(-5), lastCopyAt = now }));
        Assert.False((await Regie().GetFromJsonAsync<JsonElement>("/api/backup")).GetProperty("stickOk").GetBoolean());

        // Backup laden: nur Stände, die der Helfer gemeldet hat.
        File.WriteAllText(Path.Combine(store.BackupDir, BackupStore.StickStatusFile), JsonSerializer.Serialize(new
        {
            state = "ok", at = now, available = new[] { new { computer = "EVENT-1", file = "darts-20261206-214300.db", at = now, size = 4096 } },
        }));
        Assert.Equal(HttpStatusCode.BadRequest, (await Regie().PostAsJsonAsync("/api/backup/restore", new { computer = "EVENT-1", file = "gibt-es-nicht.db" })).StatusCode);
        Assert.Equal(HttpStatusCode.Accepted, (await Regie().PostAsJsonAsync("/api/backup/restore", new { computer = "EVENT-1", file = "darts-20261206-214300.db" })).StatusCode);
        Assert.True(File.Exists(Path.Combine(store.BackupDir, BackupStore.RestoreRequestFile)));
        Assert.Equal("waiting", (await Regie().GetFromJsonAsync<JsonElement>("/api/backup")).GetProperty("restore").GetProperty("state").GetString());
    }

    [Fact]
    public async Task Ergebnis_Datei_bringt_alle_Spielstaende_ins_Buero()
    {
        var f = await app.SeedGameAsync(playerCount: 2, rounds: 3);
        foreach (var (player, score) in new[] { (f.PlayerIds[0], 100), (f.PlayerIds[1], 140), (f.PlayerIds[0], 60) })
            Assert.Equal(HttpStatusCode.OK, (await Regie().PostAsJsonAsync($"/api/tournaments/{f.TournamentId}/games/{f.GameId}/turns", new { playerId = player, score })).StatusCode);

        var r = await Regie().PostAsync($"/api/events/{f.EventId}/package?results=true", null);
        r.EnsureSuccessStatusCode();
        Assert.EndsWith("_Ergebnis.lpdevent", r.Content.Headers.ContentDisposition?.FileNameStar ?? r.Content.Headers.ContentDisposition?.FileName?.Trim('"'));
        var file = await r.Content.ReadAsByteArrayAsync();
        var nameLen = BitConverter.ToUInt16(file, 26);
        var manifest = JsonDocument.Parse(file.AsMemory(30 + nameLen + BitConverter.ToUInt16(file, 28), (int)BitConverter.ToUInt32(file, 18))).RootElement;
        Assert.True(manifest.GetProperty("withResults").GetBoolean());
        Assert.Equal(1, manifest.GetProperty("gameCount").GetInt32());

        // Rückfrage nennt, dass die Datei Spiele mitbringt.
        var conflict = await ImportAsync(file);
        Assert.Equal(HttpStatusCode.Conflict, conflict.StatusCode);
        var c = await conflict.Content.ReadFromJsonAsync<JsonElement>();
        Assert.True(c.GetProperty("fileWithResults").GetBoolean());
        Assert.Equal(1, c.GetProperty("fileGameCount").GetInt32());

        // Im Büro (hier: Event gelöscht) laden → Spiel mit allen Aufnahmen wieder da.
        Assert.Equal(HttpStatusCode.NoContent, (await Regie().DeleteAsync($"/api/events/{f.EventId}")).StatusCode);
        Assert.Equal(HttpStatusCode.OK, (await ImportAsync(file)).StatusCode);
        using var scope = app.Services.CreateScope();
        var db = scope.ServiceProvider.GetRequiredService<LetsPlayDarts.Infrastructure.DartsDbContext>();
        var game = await Microsoft.EntityFrameworkCore.EntityFrameworkQueryableExtensions.SingleAsync(db.Games.Where(g => g.Id == f.GameId));
        Assert.Equal([100, 60], game.Entries.Single(e => e.PlayerId == f.PlayerIds[0]).RoundScores);
        Assert.Equal([140], game.Entries.Single(e => e.PlayerId == f.PlayerIds[1]).RoundScores);

        // Normale Event-Datei bleibt ohne Spiele.
        var plain = await ExportAsync(f.EventId);
        var plainManifest = JsonDocument.Parse(plain.AsMemory(30 + BitConverter.ToUInt16(plain, 26) + BitConverter.ToUInt16(plain, 28), (int)BitConverter.ToUInt32(plain, 18))).RootElement;
        Assert.False(plainManifest.GetProperty("withResults").GetBoolean());
    }

    [Fact]
    public async Task App_Schluessel_nur_wenn_eingestellt_und_nur_fuer_Board_und_Wuerfe()
    {
        var f = await app.SeedGameAsync();
        var claimUrl = $"/api/events/{f.EventId}/devices/claim";
        object claim = new { clientDeviceId = Guid.NewGuid(), boardNumber = 1 };

        // Ohne eingestellten Schlüssel: keine Prüfung (Chrome-Tablets wie bisher).
        Assert.NotEqual(HttpStatusCode.Forbidden, (await app.CreateClient().PostAsJsonAsync(claimUrl, claim)).StatusCode);

        // Mit Schlüssel (docker\.env: App__Key=…): ohne Header kein Board, keine Würfe.
        using var secured = app.WithWebHostBuilder(b => b.UseSetting("App:Key", "lpd-test-schluessel"));
        var browser = secured.CreateClient();
        var rejected = await browser.PostAsJsonAsync(claimUrl, claim);
        Assert.Equal(HttpStatusCode.Forbidden, rejected.StatusCode);
        Assert.Equal("app_required", (await rejected.Content.ReadFromJsonAsync<JsonElement>()).GetProperty("code").GetString());
        Assert.Equal(HttpStatusCode.Forbidden, (await browser.PostAsJsonAsync(f.TurnsUrl, new { clientTurnId = Guid.NewGuid(), gameId = f.GameId, playerId = f.PlayerIds[0], score = 60 })).StatusCode);

        // Lesen, Board-Monitore und Turnierleitung bleiben frei.
        Assert.NotEqual(HttpStatusCode.Forbidden, (await browser.GetAsync($"/api/events/{f.EventId}/pairing/boards")).StatusCode);
        Assert.NotEqual(HttpStatusCode.Forbidden, (await browser.PostAsJsonAsync($"/api/events/{f.EventId}/devices/announce", new { clientDeviceId = Guid.NewGuid(), type = "BoardMonitor", shortCode = "AB12" })).StatusCode);

        // Mit Schlüssel (die App „LPD Turnier“): wie bisher.
        var appClient = secured.CreateClient();
        appClient.DefaultRequestHeaders.Add("X-LPD-App-Key", "lpd-test-schluessel");
        Assert.NotEqual(HttpStatusCode.Forbidden, (await appClient.PostAsJsonAsync(claimUrl, claim)).StatusCode);
        var wrong = secured.CreateClient();
        wrong.DefaultRequestHeaders.Add("X-LPD-App-Key", "falsch");
        Assert.Equal(HttpStatusCode.Forbidden, (await wrong.PostAsJsonAsync(claimUrl, claim)).StatusCode);
    }
}
