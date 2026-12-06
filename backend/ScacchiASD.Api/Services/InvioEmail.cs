using System.Net;
using Azure;
using Azure.Communication.Email;

namespace ScacchiASD.Api.Services;

// Pulsante dentro l'email (es. "Conferma la tua email").
public record PulsanteEmail(string Testo, string Indirizzo);

// Invia email con Azure Communication Services (servizio acs-scacchiasd, vedi infra/crea-email.ps1).
// Nessuna password: l'EmailClient usa l'identita' dell'app su Azure e il login di Azure CLI in locale.
public class InvioEmail(EmailClient client, IConfiguration configurazione, ILogger<InvioEmail> log)
{
  private readonly string mittente = configurazione["Email:Mittente"]
    ?? throw new InvalidOperationException("Manca l'impostazione Email:Mittente.");

  // True se il servizio ha accettato l'email (la consegna vera avviene subito dopo, in autonomia).
  // testoDopo: paragrafo facoltativo sotto il pulsante.
  public async Task<bool> InviaAsync(
    string destinatario,
    string oggetto,
    string testo,
    CancellationToken ct,
    PulsanteEmail? pulsante = null,
    string? testoDopo = null)
  {
    try
    {
      var messaggio = new EmailMessage(
        mittente,
        destinatario,
        new EmailContent(oggetto)
        {
          PlainText = TestoSemplice(testo, pulsante, testoDopo),
          Html = Html(testo, pulsante, testoDopo),
        });
      // Content-Language e lang="it": dichiarano l'italiano, cosi' Gmail non propone la traduzione.
      messaggio.Headers.Add("Content-Language", "it");
      await client.SendAsync(WaitUntil.Started, messaggio, ct);
      return true;
    }
    catch (Exception ex) when (ex is RequestFailedException or Azure.Identity.AuthenticationFailedException)
    {
      log.LogError(ex, "Invio email fallito verso {Destinatario}", destinatario);
      return false;
    }
  }

  // Per i programmi di posta che non mostrano l'HTML: il link scritto per intero.
  private static string TestoSemplice(string testo, PulsanteEmail? pulsante, string? testoDopo)
  {
    var parti = new List<string> { testo };
    if (pulsante is not null) parti.Add($"{pulsante.Testo}: {pulsante.Indirizzo}");
    if (testoDopo is not null) parti.Add(testoDopo);
    return string.Join("\n\n", parti);
  }

  private static string Html(string testo, PulsanteEmail? pulsante, string? testoDopo)
  {
    static string Paragrafo(string t) =>
      $"<p style=\"margin:0 0 16px\">{WebUtility.HtmlEncode(t).Replace("\n", "<br>")}</p>";

    var corpo = Paragrafo(testo);
    if (pulsante is not null)
    {
      var link = WebUtility.HtmlEncode(pulsante.Indirizzo);
      // Stili scritti sull'elemento: molti programmi di posta ignorano i fogli di stile.
      corpo +=
        $"<p style=\"margin:24px 0\"><a href=\"{link}\" style=\"display:inline-block;background:#1f4e3d;"
        + "color:#ffffff;text-decoration:none;font-weight:600;padding:12px 24px;border-radius:8px\">"
        + $"{WebUtility.HtmlEncode(pulsante.Testo)}</a></p>"
        + "<p style=\"margin:0 0 16px;font-size:13px;color:#62675f\">Se il pulsante non funziona, copia "
        + $"questo indirizzo nel browser:<br><a href=\"{link}\" style=\"color:#1f4e3d;word-break:break-all\">{link}</a></p>";
    }
    if (testoDopo is not null) corpo += Paragrafo(testoDopo);

    return "<!doctype html><html lang=\"it\"><body style=\"font-family:Arial,Helvetica,sans-serif;"
      + $"font-size:15px;color:#1d1f1c;line-height:1.5\">{corpo}</body></html>";
  }
}
