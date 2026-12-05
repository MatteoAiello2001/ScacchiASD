namespace ScacchiASD.Api.Models;

public class Socio
{
  public const int NomeMaxLength = 200;
  // 254 caratteri: lunghezza massima di un indirizzo email valido.
  public const int EmailMaxLength = 254;

  public int Id { get; set; }
  public string Nome { get; set; } = string.Empty;
  // Facoltativa nel database: i soci inseriti prima dell'email non ce l'hanno.
  public string? Email { get; set; }
}
