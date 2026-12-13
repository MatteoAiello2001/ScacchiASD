namespace ScacchiASD.Api.Models;

// Id, DataCreazione (= quando e' arrivata la richiesta dal form) e DataModifica arrivano da EntitaBase.
public class Socio : EntitaBase
{
  public const int NomeMaxLength = 200;
  // 254 caratteri: lunghezza massima di un indirizzo email valido.
  public const int EmailMaxLength = 254;

  public string Nome { get; set; } = string.Empty;
  // Facoltativa nel database: i soci inseriti prima dell'email non ce l'hanno.
  public string? Email { get; set; }

  // Diventa true quando la persona clicca "Conferma la tua email" nell'email ricevuta.
  // DataConferma resta a parte da DataModifica: dice quando ha confermato, anche se il socio
  // viene modificato dopo.
  public bool EmailConfermata { get; set; }
  public DateTimeOffset? DataConferma { get; set; }

  // Impronta (SHA-256) del codice segreto del link di conferma: il codice vero sta solo nell'email,
  // cosi' chi leggesse il database non potrebbe confermare al posto della persona.
  // Vuota per i soci inseriti prima che esistesse la conferma dell'email.
  public string? ImprontaCodiceConferma { get; set; }
}
