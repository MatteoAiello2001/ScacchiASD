namespace ScacchiASD.Api.Dtos;

// ChiaveAntiRobot: chiave pubblica del riquadro "non sono un robot" (Cloudflare Turnstile).
// AreaRiservata: false dove la lista dei soci e' spenta (prod, finche' non c'e' il login).
public record InfoDto(string Ambiente, string Versione, string ChiaveAntiRobot, bool AreaRiservata);
