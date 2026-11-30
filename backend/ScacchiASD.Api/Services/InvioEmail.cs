using System.Net;
using Azure;
using Azure.Communication.Email;

namespace ScacchiASD.Api.Services;

// Invia email con Azure Communication Services (servizio acs-scacchiasd, vedi infra/crea-email.ps1).
// Nessuna password: l'EmailClient usa l'identita' dell'app su Azure e il login di Azure CLI in locale.
public class InvioEmail(EmailClient client, IConfiguration configurazione, ILogger<InvioEmail> log)
{
  private readonly string mittente = configurazione["Email:Mittente"]
    ?? throw new InvalidOperationException("Manca l'impostazione Email:Mittente.");

  // True se il servizio ha accettato l'email (la consegna vera avviene subito dopo, in autonomia).
  public async Task<bool> InviaAsync(string destinatario, string oggetto, string testo, CancellationToken ct)
  {
    try
    {
      // lang="it" e Content-Language: dichiarano l'italiano, cosi' Gmail non propone la traduzione.
      var html = $"<!doctype html><html lang=\"it\"><body><p>{WebUtility.HtmlEncode(testo).Replace("\n", "<br>")}</p></body></html>";
      var messaggio = new EmailMessage(mittente, destinatario, new EmailContent(oggetto) { PlainText = testo, Html = html });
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
}
