using System.Net;
using System.Net.Http.Headers;
using System.Net.Http.Json;
using System.Text.Json;
using System.Text.Json.Serialization;

namespace LetsPlayDarts.Tests;

/// <summary>
/// Paket 4: „Leinwand zeigt“ (P4-31), Tempo 2–15 s (P4-03) und die Daten
/// für Welcome und Finallinie.
/// </summary>
public class Paket4Tests(TestApp app) : IClassFixture<TestApp>
{
    private static readonly JsonSerializerOptions Json = new(JsonSerializerDefaults.Web) { Converters = { new JsonStringEnumConverter() } };

    private readonly HttpClient _client = app.CreateClient();

    private HttpClient Regie()
    {
        var c = app.CreateClient();
        c.DefaultRequestHeaders.Authorization = new AuthenticationHeaderValue("Bearer", app.CreateToken());
        return c;
    }

    [Fact]
    public async Task Leinwand_zeigt_zu_Beginn_Welcome_und_wechselt_nur_auf_Anweisung()
    {
        var f = await app.SeedGameAsync();
        var settingsUrl = $"/api/events/{f.EventId}/leinwand-settings";
        var viewUrl = $"/api/events/{f.EventId}/leinwand-view";

        var start = await _client.GetFromJsonAsync<JsonElement>(settingsUrl, Json);
        Assert.Equal("welcome", start.GetProperty("view").GetString());

        Assert.Equal(HttpStatusCode.Unauthorized, (await _client.PutAsJsonAsync(viewUrl, new { view = "leaderboard" })).StatusCode);
        Assert.Equal(HttpStatusCode.BadRequest, (await Regie().PutAsJsonAsync(viewUrl, new { view = "scores" })).StatusCode);
        Assert.Equal(HttpStatusCode.OK, (await Regie().PutAsJsonAsync(viewUrl, new { view = "leaderboard" })).StatusCode);

        var after = await _client.GetFromJsonAsync<JsonElement>(settingsUrl, Json);
        Assert.Equal("leaderboard", after.GetProperty("view").GetString());
    }

    [Fact]
    public async Task Tempo_nur_zwischen_2_und_15_Sekunden()
    {
        var f = await app.SeedGameAsync();
        var url = $"/api/events/{f.EventId}/leinwand-startwerte";

        Assert.Equal(HttpStatusCode.OK, (await Regie().PutAsJsonAsync(url, new { output = "TV", scrollSeconds = 15, scrollStepRows = 5 })).StatusCode);
        Assert.Equal(HttpStatusCode.BadRequest, (await Regie().PutAsJsonAsync(url, new { output = "TV", scrollSeconds = 16, scrollStepRows = 5 })).StatusCode);
        Assert.Equal(HttpStatusCode.BadRequest, (await Regie().PutAsJsonAsync(url, new { output = "TV", scrollSeconds = 1, scrollStepRows = 5 })).StatusCode);
    }

    [Fact]
    public async Task Welcome_Daten_kommen_aus_Event_und_Turnier()
    {
        var f = await app.SeedGameAsync(rounds: 4);

        var info = await _client.GetFromJsonAsync<JsonElement>($"/api/events/{f.EventId}/leinwand-info", Json);

        Assert.Equal("Test-Event", info.GetProperty("eventName").GetString());
        Assert.Equal("Halle", info.GetProperty("location").GetString());
        Assert.Equal("Highscore", info.GetProperty("mode").GetString());
        Assert.Equal(4, info.GetProperty("rounds").GetInt32());
        Assert.Equal(16, info.GetProperty("finalPlaces").GetInt32());
        Assert.False(info.GetProperty("hasLogo").GetBoolean());
    }

    [Fact]
    public async Task Rangliste_antwortet_auch_vor_dem_Turnierstart()
    {
        var f = await app.SeedGameAsync();

        var response = await _client.GetAsync($"/api/events/{f.EventId}/leinwand-leaderboard");

        Assert.Equal(HttpStatusCode.OK, response.StatusCode);
        Assert.Empty(await response.Content.ReadFromJsonAsync<List<JsonElement>>(Json) ?? []);
    }
}
