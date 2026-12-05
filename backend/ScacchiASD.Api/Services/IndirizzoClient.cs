namespace ScacchiASD.Api.Services;

public static class IndirizzoClient
{
  // Indirizzo internet di chi fa la richiesta. Su Azure le richieste arrivano tramite il proxy di
  // App Service, che aggiunge in fondo a X-Forwarded-For l'indirizzo vero: si prende l'ultimo valore
  // (i precedenti li puo' scrivere chiunque). In locale non c'e' proxy.
  public static string? Di(HttpContext http)
  {
    var inoltrato = http.Request.Headers["X-Forwarded-For"].ToString();
    if (!string.IsNullOrWhiteSpace(inoltrato))
    {
      var ultimo = inoltrato.Split(',')[^1].Trim();
      // Puo' avere la porta (es. 1.2.3.4:5678): la porta cambia a ogni connessione, va tolta.
      var duePunti = ultimo.LastIndexOf(':');
      if (duePunti > 0 && ultimo.IndexOf(':') == duePunti) ultimo = ultimo[..duePunti];
      return ultimo;
    }
    return http.Connection.RemoteIpAddress?.ToString();
  }
}
