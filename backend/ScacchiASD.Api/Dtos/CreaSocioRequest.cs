using System.ComponentModel.DataAnnotations;
using ScacchiASD.Api.Models;

namespace ScacchiASD.Api.Dtos;

public record CreaSocioRequest(
  [Required(AllowEmptyStrings = false)]
  [StringLength(Socio.NomeMaxLength, MinimumLength = 1)]
  string Nome,
  [Required(AllowEmptyStrings = false)]
  [EmailAddress]
  [StringLength(Socio.EmailMaxLength)]
  string Email,
  // Token del riquadro "non sono un robot" (vedi Services/VerificaAntiRobot.cs).
  [Required(AllowEmptyStrings = false)]
  [StringLength(2048)]
  string TokenAntiRobot);
