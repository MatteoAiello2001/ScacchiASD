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
  // Lista e dettaglio sono per l'area riservata: dove e' spenta (prod, finche' non c'e' il login)
  // rispondono "non trovato", cosi' nessuno vede nomi ed email.
  private bool AreaRiservataAttiva => configurazione.GetValue<bool>("AreaRiservata:Attiva");

  [HttpGet]
  public async Task<ActionResult<IReadOnlyList<SocioDto>>> GetAll(CancellationToken ct)
  {
    if (!AreaRiservataAttiva) return NotFound();

    var soci = await context.Soci
      .AsNoTracking()
      .OrderBy(s => s.Nome)
      .Select(s => new SocioDto(s.Id, s.Nome, s.Email))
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
      .Select(s => new SocioDto(s.Id, s.Nome, s.Email))
      .FirstOrDefaultAsync(ct);

    return socio is null ? NotFound() : Ok(socio);
  }

  // Form pubblico: limite di richieste per indirizzo (Program.cs) e controllo "non sono un robot".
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

    var socio = new Socio { Nome = nome, Email = email };
    context.Soci.Add(socio);
    await context.SaveChangesAsync(ct);

    // Testo fisso (solo il nome cambia): il form non puo' essere usato per mandare messaggi a piacere.
    // Se l'email non parte, la richiesta resta salvata.
    var emailInviata = await invioEmail.InviaAsync(
      email,
      "Richiesta di iscrizione ricevuta - ASD Scacchi Cinisello",
      $"Ciao {nome},\n\nabbiamo ricevuto la tua richiesta di iscrizione all'ASD Scacchi Cinisello.\n\n"
        + "Se non l'hai fatta tu, ignora questa email.",
      ct);

    var dto = new SocioDto(socio.Id, socio.Nome, socio.Email);
    return CreatedAtAction(nameof(GetById), new { id = dto.Id }, new SocioCreatoDto(dto, emailInviata));
  }
}
