namespace ScacchiASD.Api.Services;

public static class ClientIp
{
  // Indirizzo internet di chi fa la richiesta. Su Azure le richieste arrivano tramite il proxy di
  // App Service, che aggiunge in fondo a X-Forwarded-For l'indirizzo vero: si prende l'ultimo valore
  // (i precedenti li puo' scrivere chiunque). In locale non c'e' proxy.
  public static string? From(HttpContext http)
  {
    var forwarded = http.Request.Headers["X-Forwarded-For"].ToString();
    if (!string.IsNullOrWhiteSpace(forwarded))
    {
      var last = forwarded.Split(',')[^1].Trim();
      // Puo' avere la porta (es. 1.2.3.4:5678): la porta cambia a ogni connessione, va tolta.
      var colon = last.LastIndexOf(':');
      if (colon > 0 && last.IndexOf(':') == colon) last = last[..colon];
      return last;
    }
    return http.Connection.RemoteIpAddress?.ToString();
  }
}
