namespace ScacchiASD.Api.Dtos;

public record SocioDto(
  int Id,
  string Nome,
  string? Email,
  DateTimeOffset? DataRichiesta,
  bool EmailConfermata,
  DateTimeOffset? DataConferma);
