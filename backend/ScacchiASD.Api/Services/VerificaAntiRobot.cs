using System.Text.Json.Serialization;

namespace ScacchiASD.Api.Services;

// Controllo "non sono un robot" con Cloudflare Turnstile (gratuito): il form invia un token generato
// dal riquadro nella pagina e qui lo si fa verificare a Cloudflare con la chiave segreta.
// Chiavi in AntiRobot:ChiaveSito (pubblica) e AntiRobot:ChiaveSegreta (solo nelle impostazioni
// dell'app su Azure, mai nel codice). In dev ci sono le chiavi di test di Cloudflare, che passano sempre.
public class VerificaAntiRobot(HttpClient http, IConfiguration configurazione, ILogger<VerificaAntiRobot> log)
{
  private const string IndirizzoVerifica = "https://challenges.cloudflare.com/turnstile/v0/siteverify";

  public async Task<bool> VerificaAsync(string token, string? ip, CancellationToken ct)
  {
    var segreta = configurazione["AntiRobot:ChiaveSegreta"];
    if (string.IsNullOrWhiteSpace(segreta))
    {
      // Senza chiave form, conferma e lista restano chiusi: meglio bloccati che senza protezione.
      log.LogError("Manca l'impostazione AntiRobot:ChiaveSegreta: tutte le verifiche anti-robot rifiutate.");
      return false;
    }

    var campi = new Dictionary<string, string> { ["secret"] = segreta, ["response"] = token };
    if (ip is not null) campi["remoteip"] = ip;

    try
    {
      using var risposta = await http.PostAsync(IndirizzoVerifica, new FormUrlEncodedContent(campi), ct);
      var esito = await risposta.Content.ReadFromJsonAsync<EsitoVerifica>(ct);
      if (esito?.Success != true)
        log.LogWarning("Verifica anti-robot non superata: {Errori}", string.Join(", ", esito?.ErrorCodes ?? []));
      return esito?.Success == true;
    }
    catch (Exception ex) when (ex is HttpRequestException or TaskCanceledException or System.Text.Json.JsonException)
    {
      log.LogError(ex, "Verifica anti-robot non raggiungibile");
      return false;
    }
  }

  private sealed record EsitoVerifica(
    [property: JsonPropertyName("success")] bool Success,
    [property: JsonPropertyName("error-codes")] string[]? ErrorCodes);
}
