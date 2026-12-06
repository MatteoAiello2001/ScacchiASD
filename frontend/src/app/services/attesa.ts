import { signal } from '@angular/core';

// Il database gratuito di Azure va in pausa dopo un'ora senza uso. Per ripartire, misurato sui log
// di novembre-dicembre 2026: tra 38 e 56 secondi (di solito circa 50). Le pagine che lo usano
// aspettano fino a 3 minuti prima di dare errore: intanto il server riprova da solo (Program.cs).
export const TEMPO_MASSIMO_MS = 180_000;

// Dopo questo tempo la pagina avvisa che il sistema si sta avviando.
export const ATTESA_LUNGA_MS = 10_000;

// Oltre il tempo solito di avvio: la pagina dice che ci sta mettendo piu' del solito.
export const ATTESA_MOLTO_LUNGA_MS = 60_000;

export type FaseAttesa = 'breve' | 'lunga' | 'moltoLunga';

// Messaggi senza parole tecniche: chi aspetta sa quanto ci vuole e che non deve chiudere la pagina.
export const MESSAGGI_ATTESA: Record<Exclude<FaseAttesa, 'breve'>, string> = {
  lunga: 'Il sistema si sta avviando: di solito ci vuole circa un minuto. Non chiudere la pagina.',
  moltoLunga: 'Ci sta mettendo più del solito, ancora un momento…',
};

// Segue quanto dura un'attesa (salvataggio, conferma, caricamento della lista).
// inizia() quando parte la richiesta, ferma() quando finisce.
export class Attesa {
  readonly fase = signal<FaseAttesa>('breve');
  private timer: ReturnType<typeof setTimeout>[] = [];

  inizia(): void {
    this.ferma();
    this.fase.set('breve');
    this.timer = [
      setTimeout(() => this.fase.set('lunga'), ATTESA_LUNGA_MS),
      setTimeout(() => this.fase.set('moltoLunga'), ATTESA_MOLTO_LUNGA_MS),
    ];
  }

  ferma(): void {
    this.timer.forEach((t) => clearTimeout(t));
    this.timer = [];
  }
}
