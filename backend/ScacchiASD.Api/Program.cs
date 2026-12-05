using Azure.Communication.Email;
using Azure.Identity;
using Microsoft.EntityFrameworkCore;
using ScacchiASD.Api.Data;
using ScacchiASD.Api.Services;

var builder = WebApplication.CreateBuilder(args);

builder.Services.AddControllers();
builder.Services.AddOpenApi();

// Invio email con Azure Communication Services, senza password: in locale con il login di
// Azure CLI (az login), su Azure con l'identita' dell'app. Credenziali esplicite, cosi' non viene
// mai usato per sbaglio un altro account (es. quello di Visual Studio).
builder.Services.AddSingleton(sp => new EmailClient(
  new Uri(builder.Configuration["Email:Endpoint"]
    ?? throw new InvalidOperationException("Manca l'impostazione Email:Endpoint.")),
  builder.Environment.IsDevelopment()
    ? new AzureCliCredential()
    : new ManagedIdentityCredential(ManagedIdentityId.SystemAssigned)));
builder.Services.AddScoped<InvioEmail>();
builder.Services.AddHttpClient<VerificaAntiRobot>();
builder.Services.AggiungiLimiteIscrizioni(builder.Configuration);

// Stringa di connessione: appsettings.<Ambiente>.json (Development, Staging, Production).
// Su Azure non c'e' nessuna password: l'app entra nel database con la sua identita' gestita di Azure.
builder.Services.AddDbContext<ScacchiASDContext>(options =>
  options.UseSqlServer(
    builder.Configuration.GetConnectionString("ScacchiASD"),
    // Il database gratuito di Azure va in pausa dopo 60 minuti senza uso e per ripartire ci mette circa
    // un minuto, a volte di piu': intanto risponde "non disponibile" (errore 40613) o non risponde
    // (Connect Timeout=60 nelle stringhe di staging e prod). EF riprova fino a 6 volte, cioe' circa
    // 2 minuti e mezzo in tutto: entro il limite del sito (3 minuti) e di Azure (circa 4 minuti).
    // -2 e' il codice del "tempo scaduto", che EF di base non considera da riprovare.
    sql => sql.EnableRetryOnFailure(
      maxRetryCount: 6,
      maxRetryDelay: TimeSpan.FromSeconds(10),
      errorNumbersToAdd: [-2])));

var app = builder.Build();

// Le migration (modifiche alle tabelle) NON partono all'avvio dell'app: le applica il rilascio
// (deploy.yml, passo "Aggiorna database"). Cosi' quando Azure riavvia l'app il database resta in
// pausa e non consuma ore gratuite. In dev si lanciano a mano (vedi README).

if (app.Environment.IsDevelopment())
{
  app.MapOpenApi();

  // In sviluppo il frontend gira a parte (npm start) e chiama il backend tramite il proxy.
  app.UseHttpsRedirection();
}

// In prod il backend serve anche il frontend compilato (cartella wwwroot): un unico pacchetto da rilasciare.
app.UseDefaultFiles();
app.UseStaticFiles();

app.UseRateLimiter();
app.UseAuthorization();
app.MapControllers();

// Qualsiasi percorso che non sia /api e non sia un file (nonfile = senza estensione) restituisce index.html.
app.MapFallbackToFile("{*path:nonfile:regex(^(?!api(/|$)).*$)}", "index.html");

app.Run();
