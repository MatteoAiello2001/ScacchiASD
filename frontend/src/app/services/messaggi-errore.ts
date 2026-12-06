// Messaggi per gli errori che possono capitare in tutte le pagine che parlano con il server.
// Restituisce null se l'errore e' specifico della pagina (ogni pagina ha il suo messaggio).
export interface ErroreServer {
  status?: number;
  error?: { errors?: Record<string, unknown>; detail?: string } | null;
}

export function messaggioErroreComune(err: ErroreServer): string | null {
  if (err?.status === 429) {
    // Il server spiega il limite quando e' per indirizzo email; altrimenti e' per connessione.
    return err.error?.detail ?? 'Troppe richieste da questa connessione. Riprova tra un’ora.';
  }
  if (err?.status === 400 && err.error?.errors?.['TokenAntiRobot']) {
    return 'Verifica "non sono un robot" non superata. Riprova.';
  }
  return null;
}
