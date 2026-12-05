using System.Threading.RateLimiting;
using Microsoft.AspNetCore.RateLimiting;

namespace ScacchiASD.Api.Services;

// Limite di richieste di iscrizione per indirizzo internet: anche superato il "non sono un robot",
// nessuno puo' mandare email a raffica. Oltre il limite il server risponde 429 (troppe richieste).
public static class LimiteIscrizioni
{
  public const string Nome = "iscrizioni";

  public static IServiceCollection AggiungiLimiteIscrizioni(this IServiceCollection servizi, IConfiguration configurazione)
  {
    // Iscrizioni:LimiteOrario in appsettings (5 su Azure, di piu' in dev per le prove).
    var limite = configurazione.GetValue("Iscrizioni:LimiteOrario", 5);

    return servizi.AddRateLimiter(opzioni =>
    {
      opzioni.RejectionStatusCode = StatusCodes.Status429TooManyRequests;
      opzioni.AddPolicy(Nome, http => RateLimitPartition.GetFixedWindowLimiter(
        IndirizzoClient.Di(http) ?? "sconosciuto",
        _ => new FixedWindowRateLimiterOptions { PermitLimit = limite, Window = TimeSpan.FromHours(1) }));
    });
  }
}
