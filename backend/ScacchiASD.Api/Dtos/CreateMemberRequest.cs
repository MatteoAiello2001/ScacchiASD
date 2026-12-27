using System.ComponentModel.DataAnnotations;
using ScacchiASD.Api.Models;

namespace ScacchiASD.Api.Dtos;

public record CreateMemberRequest(
  [Required(AllowEmptyStrings = false)]
  [StringLength(Member.FullNameMaxLength, MinimumLength = 1)]
  string FullName,
  [Required(AllowEmptyStrings = false)]
  [EmailAddress]
  [StringLength(Member.EmailMaxLength)]
  string Email,
  // Token del riquadro "non sono un robot" (vedi Services/AntiRobotVerifier.cs).
  [Required(AllowEmptyStrings = false)]
  [StringLength(2048)]
  string AntiRobotToken);
