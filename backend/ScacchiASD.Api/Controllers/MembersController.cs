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
public class MembersController(
  ScacchiASDContext context,
  EmailSender emailSender,
  AntiRobotVerifier antiRobot,
  IConfiguration configuration) : ControllerBase
{
  // Quante richieste al giorno per lo stesso indirizzo email: nessuno puo' "bombardare" una
  // persona di email anche cambiando connessione (il limite per connessione e' in Program.cs).
  private const int MaxRequestsPerEmailPerDay = 3;

  // Intestazione con il token "non sono un robot" per lista e dettaglio (sono GET: niente corpo).
  public const string AntiRobotHeader = "X-AntiRobot";

  // Lista e dettaglio sono per l'area riservata: dove e' spenta (prod, finche' non c'e' il login)
  // rispondono "non trovato", cosi' nessuno vede nomi ed email.
  private bool IsReservedAreaEnabled => configuration.GetValue<bool>("AreaRiservata:Attiva");

  // Un'unica trasformazione Member -> MemberDto: usata nelle query (EF legge solo le colonne che
  // servono) e sul socio appena creato.
  private static readonly Expression<Func<Member, MemberDto>> ToDtoExpression =
    m => new MemberDto(m.Id, m.FullName, m.Email, m.SysCreation, m.IsEmailConfirmed, m.EmailConfirmationDate,
      m.ConfirmationCodeHash != null);
  private static readonly Func<Member, MemberDto> ToDto = ToDtoExpression.Compile();

  // Lista e dettaglio: finche' non c'e' il login, chiunque apra la pagina sveglierebbe il database.
  // Il "non sono un robot" lascia passare solo persone vere, prima di toccare il database.
  [HttpGet]
  [EnableRateLimiting(RequestLimits.Database)]
  public async Task<ActionResult<IReadOnlyList<MemberDto>>> GetAll(
    [FromHeader(Name = AntiRobotHeader)] string? antiRobotToken,
    CancellationToken ct)
  {
    if (!IsReservedAreaEnabled) return NotFound();
    if (!await IsHumanAsync(antiRobotToken, ct)) return AntiRobotFailed();

    var members = await context.Members
      .AsNoTracking()
      .OrderBy(m => m.FullName)
      .Select(ToDtoExpression)
      .ToListAsync(ct);

    return Ok(members);
  }

  [HttpGet("{id:int}")]
  [EnableRateLimiting(RequestLimits.Database)]
  public async Task<ActionResult<MemberDto>> GetById(
    int id,
    [FromHeader(Name = AntiRobotHeader)] string? antiRobotToken,
    CancellationToken ct)
  {
    if (!IsReservedAreaEnabled) return NotFound();
    if (!await IsHumanAsync(antiRobotToken, ct)) return AntiRobotFailed();

    var member = await context.Members
      .AsNoTracking()
      .Where(m => m.Id == id)
      .Select(ToDtoExpression)
      .FirstOrDefaultAsync(ct);

    return member is null ? NotFound() : Ok(member);
  }

  // Form pubblico: limite di richieste per connessione (Program.cs), controllo "non sono un robot"
  // e limite per indirizzo email. Poi email con il pulsante di conferma.
  [HttpPost]
  [EnableRateLimiting(RequestLimits.SignUp)]
  public async Task<ActionResult<MemberCreatedDto>> Create(CreateMemberRequest request, CancellationToken ct)
  {
    var fullName = request.FullName.Trim();
    var email = request.Email.Trim();
    if (fullName.Length == 0)
    {
      ModelState.AddModelError(nameof(request.FullName), "Il nome non può essere vuoto.");
      return ValidationProblem(ModelState);
    }
    // Il nome finisce nell'email: niente link o indirizzi (vedi Services/MemberName.cs).
    if (!MemberName.IsValid(fullName))
    {
      ModelState.AddModelError(nameof(request.FullName), MemberName.Error);
      return ValidationProblem(ModelState);
    }

    // Prima del database: un robot respinto non sveglia il database e non manda email.
    if (!await IsHumanAsync(request.AntiRobotToken, ct)) return AntiRobotFailed();

    // Letto prima di salvare: se manca l'impostazione non resta una richiesta senza email.
    var siteUrl = (configuration["Sito:Indirizzo"]
      ?? throw new InvalidOperationException("Manca l'impostazione Sito:Indirizzo.")).TrimEnd('/');

    var now = DateTimeOffset.UtcNow;
    var recentRequests = await context.Members
      .CountAsync(m => m.Email == email && m.SysCreation > now.AddDays(-1), ct);
    if (recentRequests >= MaxRequestsPerEmailPerDay)
    {
      return Problem(
        statusCode: StatusCodes.Status429TooManyRequests,
        detail: "Troppe richieste per questo indirizzo email. Riprova domani.");
    }

    var code = ConfirmationCode.Create();
    var member = new Member
    {
      FullName = fullName,
      Email = email,
      ConfirmationCodeHash = ConfirmationCode.Hash(code),
    };
    context.Members.Add(member);
    await context.SaveChangesAsync(ct);

    // Testo fisso: dal form arrivano solo nome (solo lettere, vedi MemberName) ed email, quindi
    // non si puo' usare per mandare messaggi a piacere. Il riepilogo mostra i dati inseriti: per un
    // campo nuovo del form si aggiunge una riga. Il link porta alla pagina /conferma del sito, dove
    // la persona conferma con un pulsante. Se l'email non parte, la richiesta resta salvata.
    var emailSent = await emailSender.SendAsync(
      email,
      new EmailTemplate(
        "Conferma la tua richiesta di iscrizione - ASD Scacchi Cinisello",
        $"Ciao {fullName},\n\nabbiamo ricevuto la tua richiesta di iscrizione all'ASD Scacchi Cinisello.\n"
          + "Per completarla conferma il tuo indirizzo email con il pulsante qui sotto.",
        Summary: [new SummaryRow("Nome", fullName), new SummaryRow("Email", email)],
        Button: new EmailButton("Conferma la tua email", $"{siteUrl}/conferma?codice={code}"),
        TextAfter: "Se non hai fatto tu la richiesta, ignora questa email."),
      ct);

    var dto = ToDto(member);
    return CreatedAtAction(nameof(GetById), new { id = dto.Id }, new MemberCreatedDto(dto, emailSent));
  }

  // Chiamata dal pulsante "Conferma la mia email" della pagina /conferma. Aprire il link non basta:
  // antivirus e anteprime aprono i link da soli e confermerebbero al posto della persona.
  // Controlli dal piu' economico: forma del codice, "non sono un robot", solo poi il database.
  [HttpPost("confirm")]
  [EnableRateLimiting(RequestLimits.Database)]
  public async Task<ActionResult<EmailConfirmationDto>> ConfirmEmail(ConfirmEmailRequest request, CancellationToken ct)
  {
    var code = request.Code.Trim();
    if (!ConfirmationCode.IsValidFormat(code)) return NotFound();

    if (!await IsHumanAsync(request.AntiRobotToken, ct)) return AntiRobotFailed();

    var hash = ConfirmationCode.Hash(code);
    var member = await context.Members.FirstOrDefaultAsync(m => m.ConfirmationCodeHash == hash, ct);
    if (member is null) return NotFound();

    if (member.IsEmailConfirmed) return Ok(new EmailConfirmationDto(member.FullName, AlreadyConfirmed: true));

    member.IsEmailConfirmed = true;
    member.EmailConfirmationDate = DateTimeOffset.UtcNow;
    await context.SaveChangesAsync(ct);
    return Ok(new EmailConfirmationDto(member.FullName, AlreadyConfirmed: false));
  }

  private async Task<bool> IsHumanAsync(string? token, CancellationToken ct) =>
    !string.IsNullOrWhiteSpace(token)
    && token.Length <= 2048
    && await antiRobot.VerifyAsync(token, ClientIp.From(HttpContext), ct);

  // Stessa risposta ovunque: il sito riconosce l'errore dal campo AntiRobotToken.
  private ActionResult AntiRobotFailed()
  {
    ModelState.AddModelError("AntiRobotToken", "Verifica anti-robot non superata.");
    return ValidationProblem(ModelState);
  }
}
