using System.Net;
using System.Net.Http.Headers;
using System.Net.Http.Json;
using System.Text.Json;
using System.Text.Json.Serialization;
using LetsPlayDarts.Api.Endpoints;
using LetsPlayDarts.Api.Realtime;
using LetsPlayDarts.Domain.Entities;
using LetsPlayDarts.Domain.Enums;
using LetsPlayDarts.Infrastructure;
using Microsoft.EntityFrameworkCore;
using Microsoft.Extensions.DependencyInjection;

namespace LetsPlayDarts.Tests;

/// <summary>
/// Paket 1c (Stufe 1, nur Tablets): Board per Nummer am Tablet wählen (P1-31,
/// E-05, E-36), belegtes Board ohne Übernehmen (E-39), Ersatz-Tablet (P1-33)
/// und Geräteübersicht mit Abbruch-Protokoll (P1-32).
/// </summary>
public class Paket1cTests(TestApp app) : IClassFixture<TestApp>
{
    private static readonly JsonSerializerOptions Json = new(JsonSerializerDefaults.Web) { Converters = { new JsonStringEnumConverter() } };

    private readonly HttpClient _client = app.CreateClient();

    private HttpClient Regie()
    {
        var c = app.CreateClient();
        c.DefaultRequestHeaders.Authorization = new AuthenticationHeaderValue("Bearer", app.CreateToken());
        return c;
    }

    private IDeviceOnlineTracker Tracker => app.Services.GetRequiredService<IDeviceOnlineTracker>();

    private async Task<T> InDb<T>(Func<DartsDbContext, Task<T>> work)
    {
        using var scope = app.Services.CreateScope();
        return await work(scope.ServiceProvider.GetRequiredService<DartsDbContext>());
    }

    private async Task InDb(Func<DartsDbContext, Task> work)
    {
        using var scope = app.Services.CreateScope();
        await work(scope.ServiceProvider.GetRequiredService<DartsDbContext>());
    }

    private Task<HttpResponseMessage> Claim(Guid eventId, Guid tabletId, int boardNumber) =>
        _client.PostAsJsonAsync($"/api/events/{eventId}/devices/claim", new { clientDeviceId = tabletId, boardNumber });

    /// <summary>Event mit drei Boards, ohne gekoppelte Geräte.</summary>
    private async Task<(Guid EventId, List<Guid> BoardIds)> SeedEventAsync(int boards = 3)
    {
        _ = app.Server;
        return await InDb(async db =>
        {
            var ev = new Event("Paket 1c", "Kunde", DateTime.UtcNow.Date, "Halle");
            var list = Enumerable.Range(1, boards).Select(n => new Board(n)).ToList();
            foreach (var b in list) ev.AddBoard(b);
            db.Events.Add(ev);
            await db.SaveChangesAsync();
            return (ev.Id, list.Select(b => b.Id).ToList());
        });
    }

    [Fact]
    public async Task Freies_Board_wird_per_Nummer_gekoppelt_ohne_PIN()
    {
        var (eventId, boards) = await SeedEventAsync();
        var tablet = Guid.NewGuid();

        var r = await Claim(eventId, tablet, 2);

        Assert.Equal(HttpStatusCode.OK, r.StatusCode);
        var pairing = await _client.GetFromJsonAsync<DeviceDto>($"/api/events/{eventId}/devices/{tablet}", Json);
        Assert.Equal(boards[1], pairing!.BoardId);
    }

    [Fact]
    public async Task Unbekannte_Boardnummer_wird_mit_Grund_abgelehnt()
    {
        var (eventId, _) = await SeedEventAsync();

        var r = await Claim(eventId, Guid.NewGuid(), 7);

        Assert.Equal(HttpStatusCode.NotFound, r.StatusCode);
        var body = await r.Content.ReadFromJsonAsync<ClaimRejectionDto>(Json);
        Assert.Equal(ClaimRejectionCodes.BoardNotFound, body!.Code);
        Assert.Contains("Boards 1–3", body.Message);
    }

    [Fact]
    public async Task Board_mit_eingeschaltetem_Tablet_ist_belegt_kein_Uebernehmen()
    {
        var (eventId, boards) = await SeedEventAsync();
        var first = Guid.NewGuid();
        Assert.Equal(HttpStatusCode.OK, (await Claim(eventId, first, 1)).StatusCode);
        Tracker.MarkOnline("conn-belegt", first);
        try
        {
            var r = await Claim(eventId, Guid.NewGuid(), 1);

            Assert.Equal(HttpStatusCode.Conflict, r.StatusCode);
            var body = await r.Content.ReadFromJsonAsync<ClaimRejectionDto>(Json);
            Assert.Equal(ClaimRejectionCodes.BoardBusy, body!.Code);
            Assert.Equal("Board 1 ist belegt. Bitte zuerst das Tablet an Board 1 ausschalten.", body.Message);

            // Auch der alte Weg über /pair mit force verdrängt kein eingeschaltetes Tablet.
            var pair = await _client.PostAsJsonAsync($"/api/events/{eventId}/devices/pair", new { clientDeviceId = Guid.NewGuid(), type = "Tablet", boardId = boards[0], force = true });
            Assert.Equal(HttpStatusCode.Conflict, pair.StatusCode);
        }
        finally
        {
            Tracker.MarkOffline("conn-belegt");
        }
    }

    [Fact]
    public async Task Ersatz_Tablet_bekommt_Board_wenn_altes_Tablet_aus_ist()
    {
        var (eventId, boards) = await SeedEventAsync();
        var oldTablet = Guid.NewGuid();
        var newTablet = Guid.NewGuid();
        Assert.Equal(HttpStatusCode.OK, (await Claim(eventId, oldTablet, 3)).StatusCode);

        // altes Tablet ist offline (nie verbunden bzw. ausgeschaltet)
        var r = await Claim(eventId, newTablet, 3);

        Assert.Equal(HttpStatusCode.OK, r.StatusCode);
        Assert.Equal(HttpStatusCode.NotFound, (await _client.GetAsync($"/api/events/{eventId}/devices/{oldTablet}")).StatusCode);
        var pairing = await _client.GetFromJsonAsync<DeviceDto>($"/api/events/{eventId}/devices/{newTablet}", Json);
        Assert.Equal(boards[2], pairing!.BoardId);
    }

    [Fact]
    public async Task Board_wechseln_verschiebt_die_Kopplung_desselben_Tablets()
    {
        var (eventId, boards) = await SeedEventAsync();
        var tablet = Guid.NewGuid();
        await Claim(eventId, tablet, 1);

        var r = await Claim(eventId, tablet, 2);

        Assert.Equal(HttpStatusCode.OK, r.StatusCode);
        var rows = await InDb(db => db.Devices.Where(d => d.EventId == eventId && d.ClientDeviceId == tablet).ToListAsync());
        Assert.Single(rows);
        Assert.Equal(boards[1], rows[0].BoardId);
    }

    [Fact]
    public async Task Turnierleitung_kann_Tablets_nicht_mehr_zuweisen()
    {
        var (eventId, boards) = await SeedEventAsync();

        var r = await Regie().PostAsJsonAsync($"/api/events/{eventId}/devices/{Guid.NewGuid()}/assign", new { boardId = boards[0], type = "Tablet" });

        Assert.Equal(HttpStatusCode.BadRequest, r.StatusCode);
    }

    [Fact]
    public async Task Abbruch_wird_protokolliert_kurze_Unterbrechung_nicht()
    {
        var (eventId, boards) = await SeedEventAsync();
        var tablet = Guid.NewGuid();
        await Claim(eventId, tablet, 1);
        var t0 = new DateTime(2026, 12, 5, 14, 0, 0, DateTimeKind.Utc);

        // 2 s weg (z. B. Seite neu geladen) – kein Abbruch
        await InDb(db => DeviceConnectionLogWriter.DeviceDisconnectedAsync(db, tablet, t0));
        await InDb(db => DeviceConnectionLogWriter.DeviceConnectedAsync(db, tablet, t0.AddSeconds(2)));
        Assert.Equal(0, await InDb(db => db.DeviceConnectionLogs.CountAsync(l => l.ClientDeviceId == tablet)));

        // 52 s weg – Abbruch mit Board und Dauer
        await InDb(db => DeviceConnectionLogWriter.DeviceDisconnectedAsync(db, tablet, t0.AddMinutes(10)));
        await InDb(db => DeviceConnectionLogWriter.DeviceConnectedAsync(db, tablet, t0.AddMinutes(10).AddSeconds(52)));

        var log = await Regie().GetFromJsonAsync<List<DeviceLogEntryDto>>($"/api/events/{eventId}/devices/log", Json);
        var entry = Assert.Single(log!);
        Assert.Equal(boards[0], entry.BoardId);
        Assert.Equal(1, entry.BoardNumber);
        Assert.Equal(52, entry.DurationSeconds);
    }

    [Fact]
    public async Task Geraeteuebersicht_zeigt_online_offline_und_Qualitaet()
    {
        var (eventId, _) = await SeedEventAsync();
        var onlineTablet = Guid.NewGuid();
        var offlineTablet = Guid.NewGuid();
        await Claim(eventId, onlineTablet, 1);
        await Claim(eventId, offlineTablet, 2);
        Tracker.MarkOnline("conn-uebersicht", onlineTablet);
        Tracker.ReportLatency(onlineTablet, 40);
        try
        {
            var overview = await Regie().GetFromJsonAsync<List<BoardDeviceOverviewDto>>($"/api/events/{eventId}/devices/overview", Json);

            Assert.Equal(3, overview!.Count);
            var b1 = overview[0].Tablet!;
            Assert.True(b1.IsOnline);
            Assert.Equal(40, b1.LatencyMs);
            Assert.Equal("gut", b1.Quality);
            var b2 = overview[1].Tablet!;
            Assert.False(b2.IsOnline);
            Assert.Null(b2.Quality);
            Assert.Null(overview[2].Tablet);
        }
        finally
        {
            Tracker.MarkOffline("conn-uebersicht");
        }
    }

    [Theory]
    [InlineData(40, 0, "gut")]
    [InlineData(299, 0, "gut")]
    [InlineData(300, 0, "schwach")]
    [InlineData(40, 1, "schwach")]
    [InlineData(null, 0, "gut")]
    public void Qualitaet_nach_den_Grenzen_von_Thomas(int? latencyMs, int disconnects, string expected) =>
        Assert.Equal(expected, DeviceEndpoints.Quality(latencyMs, disconnects));
}
