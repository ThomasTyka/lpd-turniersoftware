using System.Net;
using System.Net.Http.Headers;
using System.Net.Http.Json;
using System.Text.Json;
using System.Text.Json.Serialization;
using LetsPlayDarts.Api.Endpoints;
using LetsPlayDarts.Infrastructure;
using Microsoft.EntityFrameworkCore;
using Microsoft.Extensions.DependencyInjection;

namespace LetsPlayDarts.Tests;

/// <summary>Paket 6: Berichtsdaten für das Kunden-PDF und Zeit/Board je Aufnahme (P6-13, P6-14).</summary>
public class Paket6Tests(TestApp app) : IClassFixture<TestApp>
{
    private static readonly JsonSerializerOptions Json = new(JsonSerializerDefaults.Web) { Converters = { new JsonStringEnumConverter() } };

    private readonly HttpClient _client = app.CreateClient();

    private HttpClient Regie()
    {
        var c = app.CreateClient();
        c.DefaultRequestHeaders.Authorization = new AuthenticationHeaderValue("Bearer", app.CreateToken());
        return c;
    }

    private async Task Throw(Fixture f, Guid player, int score) =>
        Assert.True((await _client.PostAsJsonAsync($"{f.DeviceUrl}/turns", new { playerId = player, score })).IsSuccessStatusCode);

    [Fact]
    public async Task Bericht_nur_mit_Anmeldung()
    {
        var f = await app.SeedGameAsync();
        Assert.Equal(HttpStatusCode.Unauthorized, (await _client.GetAsync($"/api/events/{f.EventId}/report")).StatusCode);
    }

    [Fact]
    public async Task Bericht_mit_180er_Liste_Rangliste_und_allen_Spielen()
    {
        var f = await app.SeedGameAsync(playerCount: 2, rounds: 2);
        await Throw(f, f.PlayerIds[0], 180);
        await Throw(f, f.PlayerIds[1], 60);
        await Throw(f, f.PlayerIds[0], 100);
        await Throw(f, f.PlayerIds[1], 41);
        Assert.Equal(HttpStatusCode.OK, (await _client.PostAsync($"{f.DeviceUrl}/games/close", null)).StatusCode);

        var report = (await Regie().GetFromJsonAsync<ReportDto>($"/api/events/{f.EventId}/report", Json))!;

        Assert.Equal(2, report.Participants);
        Assert.Equal(1, report.Games);
        Assert.Equal(4, report.Throws);
        Assert.Equal(1, report.OneEighties);
        var oneEighty = Assert.Single(report.OneEightyList);
        Assert.Equal("Spieler1 Test", oneEighty.PlayerName);
        Assert.Equal(1, oneEighty.BoardNumber);
        Assert.Equal(DateTimeKind.Utc, oneEighty.At.Kind);
        Assert.Equal(180, report.HighestThrow!.Score);
        Assert.Equal(280, report.HighestGame!.Score);
        Assert.Equal([280, 101], report.Ranking.Select(r => r.Total));
        Assert.Equal([280], report.AllGames.First(g => g.Name == "Spieler1 Test").Games.Select(c => c.Score));
    }

    [Fact]
    public async Task Eingabe_in_der_Turnierleitung_speichert_Zeit_und_Board()
    {
        var f = await app.SeedGameAsync(playerCount: 1, rounds: 2);

        var r = await Regie().PostAsJsonAsync($"/api/tournaments/{f.TournamentId}/games/{f.GameId}/turns", new { playerId = f.PlayerIds[0], score = 140 });
        Assert.Equal(HttpStatusCode.OK, r.StatusCode);

        using var scope = app.Services.CreateScope();
        var db = scope.ServiceProvider.GetRequiredService<DartsDbContext>();
        var turn = await db.TurnSubmissions.SingleAsync(t => t.GameId == f.GameId);
        Assert.Equal(f.BoardId, turn.BoardId);
        Assert.Equal(0, turn.RoundIndex);
        Assert.Equal(140, turn.Score);
    }

    [Fact]
    public async Task Aufbereitetes_Logo_wird_gezeigt_Original_bleibt_abrufbar()
    {
        var f = await app.SeedGameAsync();
        var original = new MultipartFormDataContent { { new ByteArrayContent([1, 2, 3]) { Headers = { ContentType = new MediaTypeHeaderValue("image/jpeg") } }, "file", "logo.jpg" } };
        Assert.Equal(HttpStatusCode.OK, (await Regie().PostAsync($"/api/events/{f.EventId}/logo", original)).StatusCode);

        var style = "{\"mode\":\"auto\",\"detected\":\"plate\",\"padding\":0.12,\"colors\":[\"#00a0c8\"]}";
        var display = new MultipartFormDataContent
        {
            { new ByteArrayContent([9, 9, 9, 9]) { Headers = { ContentType = new MediaTypeHeaderValue("image/png") } }, "file", "logo.png" },
            { new StringContent(style), "style" },
        };
        Assert.Equal(HttpStatusCode.OK, (await Regie().PostAsync($"/api/events/{f.EventId}/logo/display", display)).StatusCode);

        var branding = await _client.GetFromJsonAsync<JsonElement>($"/api/events/{f.EventId}/branding", Json);
        Assert.Contains("-display-", branding.GetProperty("logoVersion").GetString());
        Assert.Equal(style, branding.GetProperty("logoStyle").GetString());
        Assert.Equal([9, 9, 9, 9], await _client.GetByteArrayAsync($"/api/events/{f.EventId}/logo"));
        Assert.Equal([1, 2, 3], await _client.GetByteArrayAsync($"/api/events/{f.EventId}/logo?original=true"));

        // Neues Original: aufbereitete Fassung fällt weg, bis die Turnierleitung sie neu liefert.
        var again = new MultipartFormDataContent { { new ByteArrayContent([4, 5]) { Headers = { ContentType = new MediaTypeHeaderValue("image/jpeg") } }, "file", "neu.jpg" } };
        await Regie().PostAsync($"/api/events/{f.EventId}/logo", again);
        Assert.Equal([4, 5], await _client.GetByteArrayAsync($"/api/events/{f.EventId}/logo"));
    }

    [Fact]
    public async Task Welcome_Video_hochladen_abspielen_und_entfernen()
    {
        var f = await app.SeedGameAsync();
        var url = $"/api/events/{f.EventId}/welcome-video";
        var bytes = Enumerable.Range(0, 5000).Select(i => (byte)(i % 251)).ToArray();

        Assert.Equal(HttpStatusCode.Unauthorized, (await _client.PutAsync(url, new ByteArrayContent(bytes) { Headers = { ContentType = new MediaTypeHeaderValue("video/mp4") } })).StatusCode);
        Assert.Equal(HttpStatusCode.BadRequest, (await Regie().PutAsync(url, new ByteArrayContent(bytes) { Headers = { ContentType = new MediaTypeHeaderValue("image/png") } })).StatusCode);
        Assert.Equal(HttpStatusCode.OK, (await Regie().PutAsync(url, new ByteArrayContent(bytes) { Headers = { ContentType = new MediaTypeHeaderValue("video/mp4") } })).StatusCode);

        var info = await _client.GetFromJsonAsync<JsonElement>($"/api/events/{f.EventId}/leinwand-info", Json);
        Assert.EndsWith(".mp4", info.GetProperty("welcomeVideoVersion").GetString());

        var ranged = new HttpRequestMessage(HttpMethod.Get, url);
        ranged.Headers.Range = new RangeHeaderValue(100, 199);
        var part = await _client.SendAsync(ranged);
        Assert.Equal(HttpStatusCode.PartialContent, part.StatusCode);
        Assert.Equal(bytes[100..200], await part.Content.ReadAsByteArrayAsync());

        Assert.Equal(HttpStatusCode.NoContent, (await Regie().DeleteAsync(url)).StatusCode);
        var after = await _client.GetFromJsonAsync<JsonElement>($"/api/events/{f.EventId}/leinwand-info", Json);
        Assert.Equal(JsonValueKind.Null, after.GetProperty("welcomeVideoVersion").ValueKind);
    }
}
