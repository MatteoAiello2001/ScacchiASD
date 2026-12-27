namespace ScacchiASD.Api.Dtos;

// AntiRobotKey: chiave pubblica del riquadro "non sono un robot" (Cloudflare Turnstile).
// ReservedArea: false dove la lista dei soci e' spenta (prod, finche' non c'e' il login).
public record InfoDto(string Environment, string Version, string AntiRobotKey, bool ReservedArea);
