using System.Linq.Expressions;
using Microsoft.AspNetCore.Mvc;
using Microsoft.AspNetCore.RateLimiting;
using Microsoft.EntityFrameworkCore;
using ScacchiASD.Api.Data;
using ScacchiASD.Api.Dtos;
using ScacchiASD.Api.Models;
using ScacchiASD.Api.Services;

namespace ScacchiASD.Api.Controllers;

[ApiController]
[Route("api/[controller]")]
public class SociController(
  ScacchiASDContext context,
  InvioEmail invioEmail,
  VerificaAntiRobot antiRobot,
  IConfiguration configurazione) : ControllerBase
{
  // Quante richieste al giorno per lo stesso indirizzo email: nessuno puo' "bombardare" una
  // persona di email anche cambiando connessione (il limite per connessione e' in Program.cs).
  private const int MaxRichiestePerEmailAlGiorno = 3;

  // Intestazione con il token "non sono un robot" per lista e dettaglio (sono GET: niente corpo).
  public const string IntestazioneAntiRobot = "X-AntiRobot";

  // Lista e dettaglio sono per l'area riservata: dove e' spenta (prod, finche' non c'e' il login)
  // rispondono "non trovato", cosi' nessuno vede nomi ed email.
  private bool AreaRiservataAttiva => configurazione.GetValue<bool>("AreaRiservata:Attiva");

  // Un'unica trasformazione Socio -> SocioDto: usata nelle query (EF legge solo le colonne che
  // servono) e sul socio appena creato.
  private static readonly Expression<Func<Socio, SocioDto>> InDto =
    s => new SocioDto(s.Id, s.Nome, s.Email, s.DataCreazione, s.EmailConfermata, s.DataConferma,
      s.ImprontaCodiceConferma != null);
  private static readonly Func<Socio, SocioDto> ADto = InDto.Compile();

  // Lista e dettaglio: finche' non c'e' il login, chiunque apra la pagina sveglierebbe il database.
  // Il "non sono un robot" lascia passare solo persone vere, prima di toccare il database.
  [HttpGet]
  [EnableRateLimiting(LimiteIscrizioni.Database)]
  public async Task<ActionResult<IReadOnlyList<SocioDto>>> GetAll(
    [FromHeader(Name = IntestazioneAntiRobot)] string? tokenAntiRobot,
    CancellationToken ct)
  {
    if (!AreaRiservataAttiva) return NotFound();
    if (!await NonERobot(tokenAntiRobot, ct)) return AntiRobotNonSuperato();

    var soci = await context.Soci
      .AsNoTracking()
      .OrderBy(s => s.Nome)
      .Select(InDto)
      .ToListAsync(ct);

    return Ok(soci);
  }

  [HttpGet("{id:int}")]
  [EnableRateLimiting(LimiteIscrizioni.Database)]
  public async Task<ActionResult<SocioDto>> GetById(
    int id,
    [FromHeader(Name = IntestazioneAntiRobot)] string? tokenAntiRobot,
    CancellationToken ct)
  {
    if (!AreaRiservataAttiva) return NotFound();
    if (!await NonERobot(tokenAntiRobot, ct)) return AntiRobotNonSuperato();

    var socio = await context.Soci
      .AsNoTracking()
      .Where(s => s.Id == id)
      .Select(InDto)
      .FirstOrDefaultAsync(ct);

    return socio is null ? NotFound() : Ok(socio);
  }

  // Form pubblico: limite di richieste per connessione (Program.cs), controllo "non sono un robot"
  // e limite per indirizzo email. Poi email con il pulsante di conferma.
  [HttpPost]
  [EnableRateLimiting(LimiteIscrizioni.Nome)]
  public async Task<ActionResult<SocioCreatoDto>> Create(CreaSocioRequest request, CancellationToken ct)
  {
    var nome = request.Nome.Trim();
    var email = request.Email.Trim();
    if (nome.Length == 0)
    {
      ModelState.AddModelError(nameof(request.Nome), "Il nome non può essere vuoto.");
      return ValidationProblem(ModelState);
    }
    // Il nome finisce nell'email: niente link o indirizzi (vedi Services/NomeSocio.cs).
    if (!NomeSocio.Valido(nome))
    {
      ModelState.AddModelError(nameof(request.Nome), NomeSocio.Errore);
      return ValidationProblem(ModelState);
    }

    // Prima del database: un robot respinto non sveglia il database e non manda email.
    if (!await NonERobot(request.TokenAntiRobot, ct)) return AntiRobotNonSuperato();

    // Letto prima di salvare: se manca l'impostazione non resta una richiesta senza email.
    var sito = (configurazione["Sito:Indirizzo"]
      ?? throw new InvalidOperationException("Manca l'impostazione Sito:Indirizzo.")).TrimEnd('/');

    var adesso = DateTimeOffset.UtcNow;
    var richiesteRecenti = await context.Soci
      .CountAsync(s => s.Email == email && s.DataCreazione > adesso.AddDays(-1), ct);
    if (richiesteRecenti >= MaxRichiestePerEmailAlGiorno)
    {
      return Problem(
        statusCode: StatusCodes.Status429TooManyRequests,
        detail: "Troppe richieste per questo indirizzo email. Riprova domani.");
    }

    var codice = CodiceConferma.Nuovo();
    var socio = new Socio
    {
      Nome = nome,
      Email = email,
      ImprontaCodiceConferma = CodiceConferma.Impronta(codice),
    };
    context.Soci.Add(socio);
    await context.SaveChangesAsync(ct);

    // Testo fisso: dal form arrivano solo nome (solo lettere, vedi NomeSocio) ed email, quindi
    // non si puo' usare per mandare messaggi a piacere. Il riepilogo mostra i dati inseriti: per un
    // campo nuovo del form si aggiunge una riga. Il link porta alla pagina /conferma del sito, dove
    // la persona conferma con un pulsante. Se l'email non parte, la richiesta resta salvata.
    var emailInviata = await invioEmail.InviaAsync(
      email,
      new ContenutoEmail(
        "Conferma la tua richiesta di iscrizione - ASD Scacchi Cinisello",
        $"Ciao {nome},\n\nabbiamo ricevuto la tua richiesta di iscrizione all'ASD Scacchi Cinisello.\n"
          + "Per completarla conferma il tuo indirizzo email con il pulsante qui sotto.",
        Riepilogo: [new RigaRiepilogo("Nome", nome), new RigaRiepilogo("Email", email)],
        Pulsante: new PulsanteEmail("Conferma la tua email", $"{sito}/conferma?codice={codice}"),
        TestoDopo: "Se non hai fatto tu la richiesta, ignora questa email."),
      ct);

    var dto = ADto(socio);
    return CreatedAtAction(nameof(GetById), new { id = dto.Id }, new SocioCreatoDto(dto, emailInviata));
  }

  // Chiamata dal pulsante "Conferma la mia email" della pagina /conferma. Aprire il link non basta:
  // antivirus e anteprime aprono i link da soli e confermerebbero al posto della persona.
  // Controlli dal piu' economico: forma del codice, "non sono un robot", solo poi il database.
  [HttpPost("conferma")]
  [EnableRateLimiting(LimiteIscrizioni.Database)]
  public async Task<ActionResult<ConfermaEmailDto>> Conferma(ConfermaEmailRequest request, CancellationToken ct)
  {
    var codice = request.Codice.Trim();
    if (!CodiceConferma.FormatoValido(codice)) return NotFound();

    if (!await NonERobot(request.TokenAntiRobot, ct)) return AntiRobotNonSuperato();

    var impronta = CodiceConferma.Impronta(codice);
    var socio = await context.Soci.FirstOrDefaultAsync(s => s.ImprontaCodiceConferma == impronta, ct);
    if (socio is null) return NotFound();

    if (socio.EmailConfermata) return Ok(new ConfermaEmailDto(socio.Nome, GiaConfermata: true));

    socio.EmailConfermata = true;
    socio.DataConferma = DateTimeOffset.UtcNow;
    await context.SaveChangesAsync(ct);
    return Ok(new ConfermaEmailDto(socio.Nome, GiaConfermata: false));
  }

  private async Task<bool> NonERobot(string? token, CancellationToken ct) =>
    !string.IsNullOrWhiteSpace(token)
    && token.Length <= 2048
    && await antiRobot.VerificaAsync(token, IndirizzoClient.Di(HttpContext), ct);

  // Stessa risposta ovunque: il sito riconosce l'errore dal campo TokenAntiRobot.
  private ActionResult AntiRobotNonSuperato()
  {
    ModelState.AddModelError("TokenAntiRobot", "Verifica anti-robot non superata.");
    return ValidationProblem(ModelState);
  }
}
