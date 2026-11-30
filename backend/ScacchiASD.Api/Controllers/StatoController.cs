using Microsoft.AspNetCore.Mvc;
using Microsoft.EntityFrameworkCore;
using ScacchiASD.Api.Data;

namespace ScacchiASD.Api.Controllers;

// "Ping" al database: lo chiama il sito all'apertura (schermata "Caricamento app") per svegliare
// il database e mostrare l'app solo quando e' pronto.
//
// ATTENZIONE: tocca davvero il database, quindi lo sveglia e consuma la quota gratuita (circa
// 55 ore al mese). NON va usato per tenere sveglie le app (Logic App la-scacchiasd-sveglia):
// quella deve chiamare /api/info, che il database non lo tocca.
[ApiController]
[Route("api/[controller]")]
public class StatoController(ScacchiASDContext context) : ControllerBase
{
  [HttpGet]
  public async Task<IActionResult> Get(CancellationToken ct)
  {
    // La domanda piu' semplice possibile al database; se e' in pausa la connessione aspetta che
    // si svegli (Connect Timeout=60) e i tempi scaduti vengono riprovati (vedi Program.cs).
    await context.Database.ExecuteSqlRawAsync("SELECT 1", ct);
    return Ok(new { stato = "pronto" });
  }
}
