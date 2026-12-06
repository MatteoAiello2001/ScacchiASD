using System.Net;
using Azure;
using Azure.Communication.Email;

namespace ScacchiASD.Api.Services;

// Contenuto di un'email, in ordine: testo, riepilogo dei dati, pulsante, testo finale.
// Riepilogo: i dati inseriti nel form (come la ricevuta di un modulo online); per un campo nuovo
// del form basta aggiungere una riga.
public record ContenutoEmail(
  string Oggetto,
  string Testo,
  IReadOnlyList<RigaRiepilogo>? Riepilogo = null,
  PulsanteEmail? Pulsante = null,
  string? TestoDopo = null);

// Una riga del riepilogo (es. "Nome" -> "Mario Rossi").
public record RigaRiepilogo(string Etichetta, string Valore);

// Pulsante dentro l'email (es. "Conferma la tua email").
public record PulsanteEmail(string Testo, string Indirizzo);

// Invia email con Azure Communication Services (servizio acs-scacchiasd, vedi infra/crea-email.ps1).
// Nessuna password: l'EmailClient usa l'identita' dell'app su Azure e il login di Azure CLI in locale.
public class InvioEmail(EmailClient client, IConfiguration configurazione, ILogger<InvioEmail> log)
{
  private const string TitoloRiepilogo = "I tuoi dati";

  private readonly string mittente = configurazione["Email:Mittente"]
    ?? throw new InvalidOperationException("Manca l'impostazione Email:Mittente.");

  // True se il servizio ha accettato l'email (la consegna vera avviene subito dopo, in autonomia).
  public async Task<bool> InviaAsync(string destinatario, ContenutoEmail contenuto, CancellationToken ct)
  {
    try
    {
      var messaggio = new EmailMessage(
        mittente,
        destinatario,
        new EmailContent(contenuto.Oggetto)
        {
          PlainText = TestoSemplice(contenuto),
          Html = Html(contenuto),
        });
      // Content-Language e lang="it": dichiarano l'italiano, cosi' Gmail non propone la traduzione.
      messaggio.Headers.Add("Content-Language", "it");
      await client.SendAsync(WaitUntil.Started, messaggio, ct);
      return true;
    }
    catch (Exception ex) when (ex is RequestFailedException or Azure.Identity.AuthenticationFailedException)
    {
      // Niente indirizzo nel log (dato personale): chi non ha ricevuto l'email si ritrova nel
      // database, tra le richieste ancora da confermare.
      log.LogError(ex, "Invio email fallito ({Oggetto})", contenuto.Oggetto);
      return false;
    }
  }

  // Per i programmi di posta che non mostrano l'HTML: il link scritto per intero.
  private static string TestoSemplice(ContenutoEmail c)
  {
    var parti = new List<string> { c.Testo };
    if (c.Riepilogo is { Count: > 0 })
      parti.Add(TitoloRiepilogo + "\n" + string.Join("\n", c.Riepilogo.Select(r => $"{r.Etichetta}: {r.Valore}")));
    if (c.Pulsante is not null) parti.Add($"{c.Pulsante.Testo}: {c.Pulsante.Indirizzo}");
    if (c.TestoDopo is not null) parti.Add(c.TestoDopo);
    return string.Join("\n\n", parti);
  }

  // Tutto il testo passa da HtmlEncode: i dati scritti nel form non diventano mai codice HTML.
  private static string Html(ContenutoEmail c)
  {
    static string Codifica(string t) => WebUtility.HtmlEncode(t);
    static string Paragrafo(string t) =>
      $"<p style=\"margin:0 0 16px\">{Codifica(t).Replace("\n", "<br>")}</p>";

    var corpo = Paragrafo(c.Testo);
    if (c.Riepilogo is { Count: > 0 })
    {
      // Tabella con stili scritti sugli elementi: molti programmi di posta ignorano i fogli di stile.
      var righe = string.Concat(c.Riepilogo.Select(r =>
        "<tr><td style=\"padding:4px 16px 4px 0;color:#62675f;vertical-align:top\">"
        + $"{Codifica(r.Etichetta)}</td><td style=\"padding:4px 0;font-weight:600\">{Codifica(r.Valore)}</td></tr>"));
      corpo +=
        $"<p style=\"margin:24px 0 8px;font-weight:600\">{Codifica(TitoloRiepilogo)}</p>"
        + $"<table role=\"presentation\" style=\"border-collapse:collapse;margin:0 0 16px\">{righe}</table>";
    }
    if (c.Pulsante is not null)
    {
      var link = Codifica(c.Pulsante.Indirizzo);
      corpo +=
        $"<p style=\"margin:24px 0\"><a href=\"{link}\" style=\"display:inline-block;background:#1f4e3d;"
        + "color:#ffffff;text-decoration:none;font-weight:600;padding:12px 24px;border-radius:8px\">"
        + $"{Codifica(c.Pulsante.Testo)}</a></p>"
        + "<p style=\"margin:0 0 16px;font-size:13px;color:#62675f\">Se il pulsante non funziona, copia "
        + $"questo indirizzo nel browser:<br><a href=\"{link}\" style=\"color:#1f4e3d;word-break:break-all\">{link}</a></p>";
    }
    if (c.TestoDopo is not null) corpo += Paragrafo(c.TestoDopo);

    return "<!doctype html><html lang=\"it\"><body style=\"font-family:Arial,Helvetica,sans-serif;"
      + $"font-size:15px;color:#1d1f1c;line-height:1.5\">{corpo}</body></html>";
  }
}
