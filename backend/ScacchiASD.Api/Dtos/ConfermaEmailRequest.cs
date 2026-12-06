using System.ComponentModel.DataAnnotations;

namespace ScacchiASD.Api.Dtos;

// Codice segreto preso dal link dell'email (pagina /conferma?codice=...).
public record ConfermaEmailRequest([Required(AllowEmptyStrings = false)][StringLength(100)] string Codice);
