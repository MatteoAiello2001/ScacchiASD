namespace ScacchiASD.Api.Dtos;

// AlreadyConfirmed: il link era gia' stato usato (nessun errore, la conferma resta valida).
public record EmailConfirmationDto(string FullName, bool AlreadyConfirmed);
