using System.Text.RegularExpressions;

namespace ScacchiASD.Api.Services;

// Il nome scritto nel form finisce nell'email mandata all'indirizzo inserito, che potrebbe essere di
// un'altra persona: se fosse libero, qualcuno potrebbe scriverci un link truffa e farlo arrivare dal
// nostro dominio. Quindi solo lettere (anche accentate), spazi, apostrofi e trattini: niente punti,
// numeri, chiocciole o simboli, con cui si scrivono link e indirizzi.
public static partial class MemberName
{
  public const string Error = "Il nome può contenere solo lettere, spazi, apostrofi e trattini.";

  public static bool IsValid(string fullName) => Pattern().IsMatch(fullName);

  // Inizia con una lettera; poi lettere, segni degli accenti, spazi, apostrofi (' e ’) e trattini.
  // \z e non $: $ accetterebbe anche un "a capo" finale.
  [GeneratedRegex(@"^\p{L}[\p{L}\p{M} '’-]*\z")]
  private static partial Regex Pattern();
}
