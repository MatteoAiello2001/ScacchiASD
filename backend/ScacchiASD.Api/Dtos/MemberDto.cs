namespace ScacchiASD.Api.Dtos;

// ConfirmationExpected: il socio e' arrivato dal form con la conferma dell'email (falso per quelli
// inseriti prima): serve alla lista per scrivere "Da confermare" solo dove ha senso.
public record MemberDto(
  int Id,
  string FullName,
  string? Email,
  DateTimeOffset SysCreation,
  bool IsEmailConfirmed,
  DateTimeOffset? EmailConfirmationDate,
  bool ConfirmationExpected);
