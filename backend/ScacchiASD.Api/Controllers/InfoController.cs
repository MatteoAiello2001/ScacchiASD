using System.Reflection;
using Microsoft.AspNetCore.Mvc;
using ScacchiASD.Api.Dtos;

namespace ScacchiASD.Api.Controllers;

// Dice al frontend in che ambiente gira, che versione e' e le impostazioni che gli servono.
// Non usa il database. Serve perche' staging e prod ricevono lo stesso identico pacchetto:
// e' il backend a sapere dove si trova (ASPNETCORE_ENVIRONMENT impostato su Azure).
[ApiController]
[Route("api/[controller]")]
public class InfoController(IWebHostEnvironment environment, IConfiguration configuration) : ControllerBase
{
  // La versione la imposta il workflow di rilascio (es. v1.0.1).
  private static readonly string Version =
    typeof(InfoController).Assembly
      .GetCustomAttribute<AssemblyInformationalVersionAttribute>()?.InformationalVersion ?? "";

  [HttpGet]
  public InfoDto Get() =>
    new(
      environment.EnvironmentName,
      environment.IsDevelopment() ? "locale" : Version,
      configuration["AntiRobot:ChiaveSito"] ?? "",
      configuration.GetValue<bool>("AreaRiservata:Attiva"));
}
