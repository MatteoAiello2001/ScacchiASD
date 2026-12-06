using System.ComponentModel.DataAnnotations;

namespace ScacchiASD.Api.Dtos;

// Codice segreto preso dal link dell'email (pagina /conferma?codice=...) e token del riquadro
// "non sono un robot" della pagina (vedi Services/VerificaAntiRobot.cs).
public record ConfermaEmailRequest(
  [Required(AllowEmptyStrings = false)]
  [StringLength(100)]
  string Codice,
  [Required(AllowEmptyStrings = false)]
  [StringLength(2048)]
  string TokenAntiRobot);
