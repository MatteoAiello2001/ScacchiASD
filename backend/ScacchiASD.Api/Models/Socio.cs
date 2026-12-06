namespace ScacchiASD.Api.Models;

public class Socio
{
  public const int NomeMaxLength = 200;
  // 254 caratteri: lunghezza massima di un indirizzo email valido.
  public const int EmailMaxLength = 254;

  public int Id { get; set; }
  public string Nome { get; set; } = string.Empty;
  // Facoltativa nel database: i soci inseriti prima dell'email non ce l'hanno.
  public string? Email { get; set; }

  // Quando e' arrivata la richiesta dal form. Vuota per i soci inseriti prima che esistesse.
  public DateTimeOffset? DataRichiesta { get; set; }

  // Diventa true quando la persona clicca "Conferma la tua email" nell'email ricevuta.
  public bool EmailConfermata { get; set; }
  public DateTimeOffset? DataConferma { get; set; }

  // Impronta (SHA-256) del codice segreto del link di conferma: il codice vero sta solo nell'email,
  // cosi' chi leggesse il database non potrebbe confermare al posto della persona.
  public string? ImprontaCodiceConferma { get; set; }
}
