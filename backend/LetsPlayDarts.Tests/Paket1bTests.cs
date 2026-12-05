using System.Net;
using System.Net.Http.Headers;
using System.Net.Http.Json;
using System.Text.Json;
using System.Text.Json.Serialization;
using LetsPlayDarts.Api.Endpoints;

namespace LetsPlayDarts.Tests;

/// <summary>
/// Paket 1b: Notiz (P1-20), Einstellungen und genau ein Turnier (P1-21, E-03),
/// Spieler-Import mit Gründen und Teams (P1-22, E-26).
/// </summary>
public class Paket1bTests(TestApp app) : IClassFixture<TestApp>
{
    private static readonly JsonSerializerOptions Json = new(JsonSerializerDefaults.Web) { Converters = { new JsonStringEnumConverter() } };

    private HttpClient Regie()
    {
        var c = app.CreateClient();
        c.DefaultRequestHeaders.Authorization = new AuthenticationHeaderValue("Bearer", app.CreateToken());
        return c;
    }

    private async Task<JsonElement> CreateEventAsync(string? note = null)
    {
        var r = await Regie().PostAsJsonAsync("/api/events", new
        {
            name = "Paket 1b",
            customerName = "Kunde",
            eventDate = "2026-12-05T00:00:00",
            location = "Halle",
            plannedBoardCount = 2,
            note,
        });
        Assert.Equal(HttpStatusCode.Created, r.StatusCode);
        var created = await r.Content.ReadFromJsonAsync<JsonElement>(Json);
        return await Regie().GetFromJsonAsync<JsonElement>($"/api/events/{created.GetProperty("id").GetGuid()}", Json);
    }

    [Fact]
    public async Task Neues_Event_hat_genau_ein_Turnier_mit_den_Startwerten()
    {
        var ev = await CreateEventAsync();

        var tournaments = ev.GetProperty("tournaments");
        Assert.Equal(1, tournaments.GetArrayLength());
        var t = tournaments[0];
        Assert.Equal("Highscore", t.GetProperty("qualificationSettings").GetProperty("mode").GetString());
        Assert.Equal(5, t.GetProperty("qualificationSettings").GetProperty("rounds").GetInt32());
        Assert.Equal(3, t.GetProperty("qualificationBestOf").GetInt32());
        Assert.Equal(16, t.GetProperty("finalPlaces").GetInt32());
        Assert.Equal(60, t.GetProperty("ceremonyHoldSeconds").GetInt32());
        Assert.False(t.GetProperty("soundEnabled").GetBoolean());
    }

    [Fact]
    public async Task Zweites_Turnier_wird_abgelehnt()
    {
        var ev = await CreateEventAsync();

        var r = await Regie().PostAsJsonAsync($"/api/events/{ev.GetProperty("id").GetGuid()}/tournaments",
            new { qualificationMode = "Highscore", qualificationRounds = 3, finalMode = "Highscore", finalRounds = 3 });

        Assert.Equal(HttpStatusCode.Conflict, r.StatusCode);
    }

    [Fact]
    public async Task Notiz_wird_gespeichert_und_beim_Bearbeiten_geaendert()
    {
        var ev = await CreateEventAsync("  Eingang über Halle B  ");
        var id = ev.GetProperty("id").GetGuid();
        Assert.Equal("Eingang über Halle B", ev.GetProperty("note").GetString());

        var r = await Regie().PutAsJsonAsync($"/api/events/{id}", new { name = "Paket 1b", customerName = "Kunde", eventDate = "2026-12-05T00:00:00", location = "Halle", note = "" });
        Assert.Equal(HttpStatusCode.OK, r.StatusCode);

        var after = await Regie().GetFromJsonAsync<JsonElement>($"/api/events/{id}", Json);
        Assert.Equal(JsonValueKind.Null, after.GetProperty("note").ValueKind);
    }

    [Fact]
    public async Task Finalplaetze_nur_bis_zum_Finalstart_aenderbar()
    {
        var ev = await CreateEventAsync();
        var eventId = ev.GetProperty("id").GetGuid();
        var tid = ev.GetProperty("tournaments")[0].GetProperty("id").GetGuid();
        var url = $"/api/events/{eventId}/tournaments/{tid}/event-settings";

        Assert.Equal(HttpStatusCode.OK, (await Regie().PutAsJsonAsync(url, new { finalPlaces = 8, ceremonyHoldSeconds = 90, soundEnabled = true })).StatusCode);
        Assert.Equal(HttpStatusCode.OK, (await Regie().PutAsJsonAsync($"/api/events/{eventId}/tournaments/{tid}/status", new { status = "FinalStarted" })).StatusCode);

        var locked = await Regie().PutAsJsonAsync(url, new { finalPlaces = 4, ceremonyHoldSeconds = 90, soundEnabled = true });
        var otherStillOk = await Regie().PutAsJsonAsync(url, new { finalPlaces = 8, ceremonyHoldSeconds = 30, soundEnabled = false });

        Assert.Equal(HttpStatusCode.Conflict, locked.StatusCode);
        Assert.Equal(HttpStatusCode.OK, otherStillOk.StatusCode);
        var t = await otherStillOk.Content.ReadFromJsonAsync<JsonElement>(Json);
        Assert.Equal(8, t.GetProperty("finalPlaces").GetInt32());
        Assert.Equal(30, t.GetProperty("ceremonyHoldSeconds").GetInt32());
    }

    [Fact]
    public async Task Leinwand_Startwerte_werden_gespeichert()
    {
        var ev = await CreateEventAsync();
        var eventId = ev.GetProperty("id").GetGuid();

        var ok = await Regie().PutAsJsonAsync($"/api/events/{eventId}/leinwand-startwerte", new { output = "Beamer", scrollSeconds = 12, scrollStepRows = 3 });
        var bad = await Regie().PutAsJsonAsync($"/api/events/{eventId}/leinwand-startwerte", new { output = "Hell", scrollSeconds = 12, scrollStepRows = 3 });

        Assert.Equal(HttpStatusCode.OK, ok.StatusCode);
        Assert.Equal(HttpStatusCode.BadRequest, bad.StatusCode);
        var settings = await app.CreateClient().GetFromJsonAsync<JsonElement>($"/api/events/{eventId}/leinwand-settings", Json);
        Assert.Equal("Beamer", settings.GetProperty("output").GetString());
        Assert.Equal(12, settings.GetProperty("scrollSeconds").GetInt32());
        Assert.Equal(3, settings.GetProperty("scrollStepRows").GetInt32());
    }

    [Fact]
    public async Task Import_zaehlt_Zeilen_und_nennt_Gruende_fuer_uebersprungene()
    {
        var ev = await CreateEventAsync();
        var eventId = ev.GetProperty("id").GetGuid();
        // schon im Event
        await Regie().PostAsJsonAsync($"/api/events/{eventId}/players", new { firstName = "Peter", lastName = "Müller" });

        var r = await Regie().PostAsJsonAsync($"/api/events/{eventId}/players/import-rows", new
        {
            rows = new object[]
            {
                new { line = 2, firstName = "Anna", lastName = "Berg", team = "Team Nord" },
                new { line = 3, firstName = "Ben", lastName = "Kraus", team = "team nord" },
                new { line = 4, firstName = "anna", lastName = "berg" },
                new { line = 5, firstName = "", lastName = "" },
                new { line = 6, firstName = "Cher", lastName = "" },
                new { line = 7, firstName = "Peter", lastName = "Müller" },
                new { line = 8, firstName = "Carla", lastName = "Weiß", nickname = "Die Carla", team = "Team Süd" },
            },
        });

        Assert.Equal(HttpStatusCode.OK, r.StatusCode);
        var result = await r.Content.ReadFromJsonAsync<ImportPlayersResultDto>(Json);
        Assert.Equal(7, result!.TotalRows);
        Assert.Equal(3, result.Created);
        Assert.Equal(4, result.Skipped);
        Assert.Equal(2, result.TeamsCreated);
        Assert.Equal(4, result.PlayersInEvent);
        Assert.Equal(2, result.TeamsInEvent);
        Assert.Equal(
            [
                (4, PlayerImport.ReasonDuplicate(2)),
                (5, PlayerImport.ReasonNoName),
                (6, PlayerImport.ReasonMissingPart),
                (7, PlayerImport.ReasonInEvent),
            ],
            result.SkippedRows.Select(s => (s.Line, s.Reason)).ToList());

        var after = await Regie().GetFromJsonAsync<JsonElement>($"/api/events/{eventId}", Json);
        var nord = after.GetProperty("teams").EnumerateArray().Single(t => t.GetProperty("name").GetString() == "Team Nord");
        Assert.Equal(2, nord.GetProperty("playerIds").GetArrayLength());
    }
}
