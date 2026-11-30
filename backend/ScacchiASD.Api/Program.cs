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

// Stringa di connessione: appsettings.<Ambiente>.json (Development, Staging, Production).
// Su Azure non c'e' nessuna password: l'app entra nel database con la sua identita' gestita di Azure.
builder.Services.AddDbContext<ScacchiASDContext>(options =>
  options.UseSqlServer(
    builder.Configuration.GetConnectionString("ScacchiASD"),
    // Il database gratuito di Azure va in pausa dopo 60 minuti senza uso e ci mette fino a circa
    // un minuto a ripartire. Il collegamento aspetta fino a 60 secondi (Connect Timeout=60 nelle
    // stringhe di connessione di staging e prod) e, se scade comunque, riprova invece di dare errore:
    // -2 e' il codice del "tempo scaduto", che EF di base non considera da riprovare.
    sql => sql.EnableRetryOnFailure(
      maxRetryCount: 3,
      maxRetryDelay: TimeSpan.FromSeconds(10),
      errorNumbersToAdd: [-2])));

var app = builder.Build();

// Fuori dal dev le migration le applica l'app all'avvio. In dev si lanciano a mano (vedi README).
if (!app.Environment.IsDevelopment())
{
  using var scope = app.Services.CreateScope();
  scope.ServiceProvider.GetRequiredService<ScacchiASDContext>().Database.Migrate();
}

if (app.Environment.IsDevelopment())
{
  app.MapOpenApi();

  // In sviluppo il frontend gira a parte (npm start) e chiama il backend tramite il proxy.
  app.UseHttpsRedirection();
}

// In prod il backend serve anche il frontend compilato (cartella wwwroot): un unico pacchetto da rilasciare.
app.UseDefaultFiles();
app.UseStaticFiles();

app.UseAuthorization();
app.MapControllers();

// Qualsiasi percorso che non sia /api e non sia un file (nonfile = senza estensione) restituisce index.html.
app.MapFallbackToFile("{*path:nonfile:regex(^(?!api(/|$)).*$)}", "index.html");

app.Run();
