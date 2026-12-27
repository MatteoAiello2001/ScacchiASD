using System.Net;
using Azure;
using Azure.Communication.Email;

namespace ScacchiASD.Api.Services;

// Contenuto di un'email, in ordine: testo, riepilogo dei dati, pulsante, testo finale.
// Summary: i dati inseriti nel form (come la ricevuta di un modulo online); per un campo nuovo
// del form basta aggiungere una riga.
public record EmailTemplate(
  string Subject,
  string Text,
  IReadOnlyList<SummaryRow>? Summary = null,
  EmailButton? Button = null,
  string? TextAfter = null);

// Una riga del riepilogo (es. "Nome" -> "Mario Rossi").
public record SummaryRow(string Label, string Value);

// Pulsante dentro l'email (es. "Conferma la tua email").
public record EmailButton(string Text, string Url);

// Invia email con Azure Communication Services (servizio acs-scacchiasd, vedi infra/crea-email.ps1).
// Nessuna password: l'EmailClient usa l'identita' dell'app su Azure e il login di Azure CLI in locale.
public class EmailSender(EmailClient client, IConfiguration configuration, ILogger<EmailSender> log)
{
  private const string SummaryTitle = "I tuoi dati";

  private readonly string sender = configuration["Email:Mittente"]
    ?? throw new InvalidOperationException("Manca l'impostazione Email:Mittente.");

  // True se il servizio ha accettato l'email (la consegna vera avviene subito dopo, in autonomia).
  public async Task<bool> SendAsync(string recipient, EmailTemplate content, CancellationToken ct)
  {
    try
    {
      var message = new EmailMessage(
        sender,
        recipient,
        new EmailContent(content.Subject)
        {
          PlainText = ToPlainText(content),
          Html = Html(content),
        });
      // Content-Language e lang="it": dichiarano l'italiano, cosi' Gmail non propone la traduzione.
      message.Headers.Add("Content-Language", "it");
      await client.SendAsync(WaitUntil.Started, message, ct);
      return true;
    }
    catch (Exception ex) when (ex is RequestFailedException or Azure.Identity.AuthenticationFailedException)
    {
      // Niente indirizzo nel log (dato personale): chi non ha ricevuto l'email si ritrova nel
      // database, tra le richieste ancora da confermare.
      log.LogError(ex, "Invio email fallito ({Subject})", content.Subject);
      return false;
    }
  }

  // Per i programmi di posta che non mostrano l'HTML: il link scritto per intero.
  private static string ToPlainText(EmailTemplate c)
  {
    var parts = new List<string> { c.Text };
    if (c.Summary is { Count: > 0 })
      parts.Add(SummaryTitle + "\n" + string.Join("\n", c.Summary.Select(r => $"{r.Label}: {r.Value}")));
    if (c.Button is not null) parts.Add($"{c.Button.Text}: {c.Button.Url}");
    if (c.TextAfter is not null) parts.Add(c.TextAfter);
    return string.Join("\n\n", parts);
  }

  // Tutto il testo passa da HtmlEncode: i dati scritti nel form non diventano mai codice HTML.
  private static string Html(EmailTemplate c)
  {
    static string Encode(string t) => WebUtility.HtmlEncode(t);
    static string Paragraph(string t) =>
      $"<p style=\"margin:0 0 16px\">{Encode(t).Replace("\n", "<br>")}</p>";

    var body = Paragraph(c.Text);
    if (c.Summary is { Count: > 0 })
    {
      // Tabella con stili scritti sugli elementi: molti programmi di posta ignorano i fogli di stile.
      var rows = string.Concat(c.Summary.Select(r =>
        "<tr><td style=\"padding:4px 16px 4px 0;color:#62675f;vertical-align:top\">"
        + $"{Encode(r.Label)}</td><td style=\"padding:4px 0;font-weight:600\">{Encode(r.Value)}</td></tr>"));
      body +=
        $"<p style=\"margin:24px 0 8px;font-weight:600\">{Encode(SummaryTitle)}</p>"
        + $"<table role=\"presentation\" style=\"border-collapse:collapse;margin:0 0 16px\">{rows}</table>";
    }
    if (c.Button is not null)
    {
      var link = Encode(c.Button.Url);
      body +=
        $"<p style=\"margin:24px 0\"><a href=\"{link}\" style=\"display:inline-block;background:#1f4e3d;"
        + "color:#ffffff;text-decoration:none;font-weight:600;padding:12px 24px;border-radius:8px\">"
        + $"{Encode(c.Button.Text)}</a></p>"
        + "<p style=\"margin:0 0 16px;font-size:13px;color:#62675f\">Se il pulsante non funziona, copia "
        + $"questo indirizzo nel browser:<br><a href=\"{link}\" style=\"color:#1f4e3d;word-break:break-all\">{link}</a></p>";
    }
    if (c.TextAfter is not null) body += Paragraph(c.TextAfter);

    return "<!doctype html><html lang=\"it\"><body style=\"font-family:Arial,Helvetica,sans-serif;"
      + $"font-size:15px;color:#1d1f1c;line-height:1.5\">{body}</body></html>";
  }
}
