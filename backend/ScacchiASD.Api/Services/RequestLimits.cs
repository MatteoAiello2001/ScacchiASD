using System.Threading.RateLimiting;
using Microsoft.AspNetCore.RateLimiting;

namespace ScacchiASD.Api.Services;

// Limiti di richieste per indirizzo internet sugli indirizzi pubblici. Oltre il limite il server
// risponde 429 (troppe richieste) senza toccare il database.
public static class RequestLimits
{
  // Form di iscrizione: anche superato il "non sono un robot", nessuno puo' mandare email a raffica.
  public const string SignUp = "sign-up";

  // Conferma dell'email e lista dei soci: ogni richiesta puo' svegliare il database (ore gratuite
  // contate), quindi anche queste hanno un tetto.
  public const string Database = "database";

  public static IServiceCollection AddRequestLimits(this IServiceCollection services, IConfiguration configuration)
  {
    // In appsettings (valori bassi su Azure, piu' alti in dev per le prove).
    var signUpLimit = configuration.GetValue("Iscrizioni:LimiteOrario", 5);
    var databaseLimit = configuration.GetValue("Iscrizioni:LimiteOrarioDatabase", 30);

    return services.AddRateLimiter(options =>
    {
      options.RejectionStatusCode = StatusCodes.Status429TooManyRequests;
      options.AddPolicy(SignUp, http => PerHour(http, signUpLimit));
      options.AddPolicy(Database, http => PerHour(http, databaseLimit));
    });
  }

  private static RateLimitPartition<string> PerHour(HttpContext http, int limit) =>
    RateLimitPartition.GetFixedWindowLimiter(
      ClientIp.From(http) ?? "sconosciuto",
      _ => new FixedWindowRateLimiterOptions { PermitLimit = limit, Window = TimeSpan.FromHours(1) });
}
