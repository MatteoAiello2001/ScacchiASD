namespace ScacchiASD.Api.Dtos;

// Risposta all'inserimento: il socio salvato e se l'email e' partita.
// Il socio resta salvato anche se l'email non parte.
public record MemberCreatedDto(MemberDto Member, bool EmailSent);
