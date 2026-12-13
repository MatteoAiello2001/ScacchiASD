namespace ScacchiASD.Api.Dtos;

// ConfermaPrevista: il socio e' arrivato dal form con la conferma dell'email (falso per quelli
// inseriti prima): serve alla lista per scrivere "Da confermare" solo dove ha senso.
public record SocioDto(
  int Id,
  string Nome,
  string? Email,
  DateTimeOffset DataCreazione,
  bool EmailConfermata,
  DateTimeOffset? DataConferma,
  bool ConfermaPrevista);
