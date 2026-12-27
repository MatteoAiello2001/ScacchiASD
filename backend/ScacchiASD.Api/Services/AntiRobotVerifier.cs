using System.Text.Json.Serialization;

namespace ScacchiASD.Api.Services;

// Controllo "non sono un robot" con Cloudflare Turnstile (gratuito): il form invia un token generato
// dal riquadro nella pagina e qui lo si fa verificare a Cloudflare con la chiave segreta.
// Chiavi in AntiRobot:ChiaveSito (pubblica) e AntiRobot:ChiaveSegreta (solo nelle impostazioni
// dell'app su Azure, mai nel codice). In dev ci sono le chiavi di test di Cloudflare, che passano sempre.
public class AntiRobotVerifier(HttpClient http, IConfiguration configuration, ILogger<AntiRobotVerifier> log)
{
  private const string VerifyUrl = "https://challenges.cloudflare.com/turnstile/v0/siteverify";

  public async Task<bool> VerifyAsync(string token, string? ip, CancellationToken ct)
  {
    var secret = configuration["AntiRobot:ChiaveSegreta"];
    if (string.IsNullOrWhiteSpace(secret))
    {
      // Senza chiave form, conferma e lista restano chiusi: meglio bloccati che senza protezione.
      log.LogError("Manca l'impostazione AntiRobot:ChiaveSegreta: tutte le verifiche anti-robot rifiutate.");
      return false;
    }

    var fields = new Dictionary<string, string> { ["secret"] = secret, ["response"] = token };
    if (ip is not null) fields["remoteip"] = ip;

    try
    {
      using var response = await http.PostAsync(VerifyUrl, new FormUrlEncodedContent(fields), ct);
      var result = await response.Content.ReadFromJsonAsync<VerifyResult>(ct);
      if (result?.Success != true)
        log.LogWarning("Verifica anti-robot non superata: {Errors}", string.Join(", ", result?.ErrorCodes ?? []));
      return result?.Success == true;
    }
    catch (Exception ex) when (ex is HttpRequestException or TaskCanceledException or System.Text.Json.JsonException)
    {
      log.LogError(ex, "Verifica anti-robot non raggiungibile");
      return false;
    }
  }

  private sealed record VerifyResult(
    [property: JsonPropertyName("success")] bool Success,
    [property: JsonPropertyName("error-codes")] string[]? ErrorCodes);
}
