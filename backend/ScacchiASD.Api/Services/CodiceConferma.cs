using System.Security.Cryptography;
using System.Text;

namespace ScacchiASD.Api.Services;

// Codice segreto del link di conferma: 32 byte casuali (impossibile da indovinare), in un formato
// che si puo' mettere in un link. Nel database si salva solo l'impronta (SHA-256).
public static class CodiceConferma
{
  public static string Nuovo() =>
    Convert.ToBase64String(RandomNumberGenerator.GetBytes(32))
      .TrimEnd('=').Replace('+', '-').Replace('/', '_');

  public static string Impronta(string codice) =>
    Convert.ToHexStringLower(SHA256.HashData(Encoding.UTF8.GetBytes(codice)));
}
