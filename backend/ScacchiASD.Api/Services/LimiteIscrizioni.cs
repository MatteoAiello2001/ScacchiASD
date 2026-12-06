using System.Threading.RateLimiting;
using Microsoft.AspNetCore.RateLimiting;

namespace ScacchiASD.Api.Services;

// Limiti di richieste per indirizzo internet sugli indirizzi pubblici. Oltre il limite il server
// risponde 429 (troppe richieste) senza toccare il database.
public static class LimiteIscrizioni
{
  // Form di iscrizione: anche superato il "non sono un robot", nessuno puo' mandare email a raffica.
  public const string Nome = "iscrizioni";

  // Conferma dell'email e lista dei soci: ogni richiesta puo' svegliare il database (ore gratuite
  // contate), quindi anche queste hanno un tetto.
  public const string Database = "database";

  public static IServiceCollection AggiungiLimiteIscrizioni(this IServiceCollection servizi, IConfiguration configurazione)
  {
    // In appsettings (valori bassi su Azure, piu' alti in dev per le prove).
    var limiteIscrizioni = configurazione.GetValue("Iscrizioni:LimiteOrario", 5);
    var limiteDatabase = configurazione.GetValue("Iscrizioni:LimiteOrarioDatabase", 30);

    return servizi.AddRateLimiter(opzioni =>
    {
      opzioni.RejectionStatusCode = StatusCodes.Status429TooManyRequests;
      opzioni.AddPolicy(Nome, http => PerOra(http, limiteIscrizioni));
      opzioni.AddPolicy(Database, http => PerOra(http, limiteDatabase));
    });
  }

  private static RateLimitPartition<string> PerOra(HttpContext http, int limite) =>
    RateLimitPartition.GetFixedWindowLimiter(
      IndirizzoClient.Di(http) ?? "sconosciuto",
      _ => new FixedWindowRateLimiterOptions { PermitLimit = limite, Window = TimeSpan.FromHours(1) });
}
