import { signal } from '@angular/core';

// Il database gratuito di Azure va in pausa dopo un'ora senza uso. Per ripartire, misurato sui log
// di novembre-dicembre 2026: tra 38 e 56 secondi (di solito circa 50). Le pagine che lo usano
// aspettano fino a 3 minuti prima di dare errore: intanto il server riprova da solo (Program.cs).
export const MAX_WAIT_MS = 180_000;

// Dopo questo tempo la pagina avvisa che il sistema si sta avviando.
export const LONG_WAIT_MS = 10_000;

// Oltre il tempo solito di avvio: la pagina dice che ci sta mettendo piu' del solito.
export const VERY_LONG_WAIT_MS = 60_000;

export type WaitingPhase = 'short' | 'long' | 'veryLong';

// Messaggi senza parole tecniche: chi aspetta sa quanto ci vuole e che non deve chiudere la pagina.
export const WAITING_MESSAGES: Record<Exclude<WaitingPhase, 'short'>, string> = {
  long: 'Il sistema si sta avviando: di solito ci vuole circa un minuto. Non chiudere la pagina.',
  veryLong: 'Ci sta mettendo più del solito, ancora un momento…',
};

// Segue quanto dura un'attesa (salvataggio, conferma, caricamento della lista).
// start() quando parte la richiesta, stop() quando finisce.
export class Waiting {
  readonly phase = signal<WaitingPhase>('short');
  private timers: ReturnType<typeof setTimeout>[] = [];

  start(): void {
    this.stop();
    this.phase.set('short');
    this.timers = [
      setTimeout(() => this.phase.set('long'), LONG_WAIT_MS),
      setTimeout(() => this.phase.set('veryLong'), VERY_LONG_WAIT_MS),
    ];
  }

  stop(): void {
    this.timers.forEach((t) => clearTimeout(t));
    this.timers = [];
  }
}
