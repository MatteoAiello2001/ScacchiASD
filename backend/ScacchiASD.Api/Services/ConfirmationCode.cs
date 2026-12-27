using System.Security.Cryptography;
using System.Text;

namespace ScacchiASD.Api.Services;

// Codice segreto del link di conferma: 32 byte casuali (impossibile da indovinare), in un formato
// che si puo' mettere in un link. Nel database si salva solo l'impronta (SHA-256).
public static class ConfirmationCode
{
  // 32 byte in base64 senza "=" finali sono sempre 43 caratteri.
  private const int CodeLength = 43;

  public static string Create() =>
    Convert.ToBase64String(RandomNumberGenerator.GetBytes(32))
      .TrimEnd('=').Replace('+', '-').Replace('/', '_');

  // Un codice che non ha la forma giusta non puo' esistere: si scarta senza chiedere al database.
  public static bool IsValidFormat(string code) =>
    code.Length == CodeLength && code.All(c => char.IsAsciiLetterOrDigit(c) || c is '-' or '_');

  public static string Hash(string code) =>
    Convert.ToHexStringLower(SHA256.HashData(Encoding.UTF8.GetBytes(code)));
}
