namespace ScacchiASD.Api.Dtos;

// GiaConfermata: il link era gia' stato usato (nessun errore, la conferma resta valida).
public record ConfermaEmailDto(string Nome, bool GiaConfermata);
