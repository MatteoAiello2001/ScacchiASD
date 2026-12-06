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

  // Lista e dettaglio sono per l'area riservata: dove e' spenta (prod, finche' non c'e' il login)
  // rispondono "non trovato", cosi' nessuno vede nomi ed email.
  private bool AreaRiservataAttiva => configurazione.GetValue<bool>("AreaRiservata:Attiva");

  private static SocioDto ADto(Socio s) =>
    new(s.Id, s.Nome, s.Email, s.DataRichiesta, s.EmailConfermata, s.DataConferma);

  [HttpGet]
  public async Task<ActionResult<IReadOnlyList<SocioDto>>> GetAll(CancellationToken ct)
  {
    if (!AreaRiservataAttiva) return NotFound();

    var soci = await context.Soci
      .AsNoTracking()
      .OrderBy(s => s.Nome)
      .Select(s => new SocioDto(s.Id, s.Nome, s.Email, s.DataRichiesta, s.EmailConfermata, s.DataConferma))
      .ToListAsync(ct);

    return Ok(soci);
  }

  [HttpGet("{id:int}")]
  public async Task<ActionResult<SocioDto>> GetById(int id, CancellationToken ct)
  {
    if (!AreaRiservataAttiva) return NotFound();

    var socio = await context.Soci
      .AsNoTracking()
      .Where(s => s.Id == id)
      .Select(s => new SocioDto(s.Id, s.Nome, s.Email, s.DataRichiesta, s.EmailConfermata, s.DataConferma))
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

    // Prima del database: un robot respinto non sveglia il database e non manda email.
    if (!await antiRobot.VerificaAsync(request.TokenAntiRobot, IndirizzoClient.Di(HttpContext), ct))
    {
      ModelState.AddModelError(nameof(request.TokenAntiRobot), "Verifica anti-robot non superata.");
      return ValidationProblem(ModelState);
    }

    var adesso = DateTimeOffset.UtcNow;
    var richiesteRecenti = await context.Soci
      .CountAsync(s => s.Email == email && s.DataRichiesta > adesso.AddDays(-1), ct);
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
      DataRichiesta = adesso,
      ImprontaCodiceConferma = CodiceConferma.Impronta(codice),
    };
    context.Soci.Add(socio);
    await context.SaveChangesAsync(ct);

    // Testo fisso (cambia solo il nome): il form non si puo' usare per mandare messaggi a piacere.
    // Il link porta alla pagina /conferma del sito, che conferma l'email.
    // Se l'email non parte, la richiesta resta salvata (da confermare).
    var sito = (configurazione["Sito:Indirizzo"]
      ?? throw new InvalidOperationException("Manca l'impostazione Sito:Indirizzo.")).TrimEnd('/');
    var emailInviata = await invioEmail.InviaAsync(
      email,
      "Conferma la tua richiesta di iscrizione - ASD Scacchi Cinisello",
      $"Ciao {nome},\n\nabbiamo ricevuto la tua richiesta di iscrizione all'ASD Scacchi Cinisello.\n"
        + "Per completarla conferma il tuo indirizzo email:",
      ct,
      new PulsanteEmail("Conferma la tua email", $"{sito}/conferma?codice={codice}"),
      "Se non hai fatto tu la richiesta, ignora questa email.");

    var dto = ADto(socio);
    return CreatedAtAction(nameof(GetById), new { id = dto.Id }, new SocioCreatoDto(dto, emailInviata));
  }

  // Chiamata dalla pagina /conferma (aperta dal pulsante nell'email). E' la pagina a confermare,
  // non il link da solo: alcuni programmi di posta aprono i link per controllarli e
  // confermerebbero al posto della persona.
  [HttpPost("conferma")]
  public async Task<ActionResult<ConfermaEmailDto>> Conferma(ConfermaEmailRequest request, CancellationToken ct)
  {
    var impronta = CodiceConferma.Impronta(request.Codice.Trim());
    var socio = await context.Soci.FirstOrDefaultAsync(s => s.ImprontaCodiceConferma == impronta, ct);
    if (socio is null) return NotFound();

    if (socio.EmailConfermata) return Ok(new ConfermaEmailDto(socio.Nome, GiaConfermata: true));

    socio.EmailConfermata = true;
    socio.DataConferma = DateTimeOffset.UtcNow;
    await context.SaveChangesAsync(ct);
    return Ok(new ConfermaEmailDto(socio.Nome, GiaConfermata: false));
  }
}
