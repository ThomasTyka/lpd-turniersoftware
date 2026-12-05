using System.Net;
using System.Net.Http.Headers;
using System.Net.Http.Json;
using System.Text.Json;
using System.Text.Json.Serialization;
using LetsPlayDarts.Api.Endpoints;
using LetsPlayDarts.Api.Realtime;
using LetsPlayDarts.Infrastructure;
using Microsoft.Extensions.DependencyInjection;

namespace LetsPlayDarts.Tests;

/// <summary>
/// Paket 3: Durchsage (P3-12), Technik-Meldungen in der Laufzeile (P3-10),
/// Startseiten-Daten (P3-02) und Leinwand-Pause.
/// </summary>
public class Paket3Tests(TestApp app) : IClassFixture<TestApp>
{
    private static readonly JsonSerializerOptions Json = new(JsonSerializerDefaults.Web) { Converters = { new JsonStringEnumConverter() } };

    private readonly HttpClient _client = app.CreateClient();

    private HttpClient Regie()
    {
        var c = app.CreateClient();
        c.DefaultRequestHeaders.Authorization = new AuthenticationHeaderValue("Bearer", app.CreateToken());
        return c;
    }

    private async Task InDb(Func<DartsDbContext, Task> work)
    {
        using var scope = app.Services.CreateScope();
        await work(scope.ServiceProvider.GetRequiredService<DartsDbContext>());
    }

    [Fact]
    public async Task Durchsage_starten_und_beenden_ist_in_der_Laufzeile_sichtbar()
    {
        var f = await app.SeedGameAsync();

        var start = await Regie().PutAsJsonAsync($"/api/events/{f.EventId}/announcement", new { text = "Ende der Vorrunde in {countdown}", repeat = 3, targetAt = DateTime.UtcNow.AddMinutes(20) });
        Assert.Equal(HttpStatusCode.OK, start.StatusCode);

        var ticker = await _client.GetFromJsonAsync<TickerDto>($"/api/events/{f.EventId}/ticker", Json);
        Assert.Equal("Ende der Vorrunde in {countdown}", ticker!.Announcement!.Text);
        Assert.Equal(3, ticker.Announcement.Repeat);

        Assert.Equal(HttpStatusCode.NoContent, (await Regie().DeleteAsync($"/api/events/{f.EventId}/announcement")).StatusCode);
        var after = await _client.GetFromJsonAsync<TickerDto>($"/api/events/{f.EventId}/ticker", Json);
        Assert.Null(after!.Announcement);
    }

    [Fact]
    public async Task Durchsage_nur_mit_Anmeldung_und_Countdown_nur_mit_Zielzeit()
    {
        var f = await app.SeedGameAsync();

        var anonymous = await _client.PutAsJsonAsync($"/api/events/{f.EventId}/announcement", new { text = "Hallo" });
        var noTarget = await Regie().PutAsJsonAsync($"/api/events/{f.EventId}/announcement", new { text = "Ende in {countdown}" });

        Assert.Equal(HttpStatusCode.Unauthorized, anonymous.StatusCode);
        Assert.Equal(HttpStatusCode.BadRequest, noTarget.StatusCode);
    }

    [Fact]
    public async Task Tablet_laenger_als_30s_weg_wird_Technik_Meldung_bis_es_quittiert_ist()
    {
        var f = await app.SeedGameAsync();
        // vor 10 s getrennt: noch keine Meldung
        await InDb(db => DeviceConnectionLogWriter.DeviceDisconnectedAsync(db, f.TabletId, DateTime.UtcNow.AddSeconds(-10)));
        var early = await _client.GetFromJsonAsync<TickerDto>($"/api/events/{f.EventId}/ticker", Json);
        Assert.Empty(early!.Technical);

        // ein zweiter, älterer Abbruch geht nicht (offen ist schon einer) – also den offenen künstlich älter machen
        await InDb(async db =>
        {
            var entry = db.DeviceConnectionLogs.Single(l => l.ClientDeviceId == f.TabletId);
            db.Entry(entry).Property(nameof(entry.DisconnectedAt)).CurrentValue = DateTime.UtcNow.AddSeconds(-45);
            await db.SaveChangesAsync();
        });

        var ticker = await _client.GetFromJsonAsync<TickerDto>($"/api/events/{f.EventId}/ticker", Json);
        var message = Assert.Single(ticker!.Technical);
        Assert.Equal("Turnierleitung bitte zu Board 1", message.Text);
        // Zeit muss als UTC gekennzeichnet sein, sonst zeigt der Browser sie eine Stunde falsch.
        Assert.Equal(DateTimeKind.Utc, message.Since.Kind);

        var dashboard = await Regie().GetFromJsonAsync<DashboardDto>($"/api/events/{f.EventId}/dashboard", Json);
        Assert.Single(dashboard!.Technical);
        Assert.Equal(1, dashboard.GamesRunning);

        Assert.Equal(HttpStatusCode.NoContent, (await Regie().PostAsync($"/api/events/{f.EventId}/technical-messages/{message.Id}/acknowledge", null)).StatusCode);
        var after = await _client.GetFromJsonAsync<TickerDto>($"/api/events/{f.EventId}/ticker", Json);
        Assert.Empty(after!.Technical);
    }

    [Fact]
    public async Task Leinwand_Pause_wird_gespeichert_und_bleibt_ohne_Angabe_unveraendert()
    {
        var f = await app.SeedGameAsync();
        var url = $"/api/events/{f.EventId}/leinwand-startwerte";

        await Regie().PutAsJsonAsync(url, new { output = "TV", scrollSeconds = 8, scrollStepRows = 5, paused = true });
        await Regie().PutAsJsonAsync(url, new { output = "TV", scrollSeconds = 9, scrollStepRows = 5 });

        var settings = await _client.GetFromJsonAsync<JsonElement>($"/api/events/{f.EventId}/leinwand-settings", Json);
        Assert.True(settings.GetProperty("paused").GetBoolean());
        Assert.Equal(9, settings.GetProperty("scrollSeconds").GetInt32());
    }
}
