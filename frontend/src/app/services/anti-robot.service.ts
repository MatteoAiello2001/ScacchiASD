import { DOCUMENT } from '@angular/common';
import { Injectable, inject } from '@angular/core';

// Riquadro "non sono un robot" di Cloudflare Turnstile (gratuito, senza Google).
// Lo script di Cloudflare si carica solo quando una pagina mostra il riquadro (il form).
const SCRIPT = 'https://challenges.cloudflare.com/turnstile/v0/api.js?render=explicit';

interface Turnstile {
  render(
    elemento: HTMLElement,
    opzioni: {
      sitekey: string;
      language: string;
      size: 'normal' | 'compact';
      callback: (token: string) => void;
      'expired-callback': () => void;
      'error-callback': () => void;
    },
  ): string;
  reset(id: string): void;
  remove(id: string): void;
}

@Injectable({ providedIn: 'root' })
export class AntiRobotService {
  private readonly document = inject(DOCUMENT);
  private caricamento?: Promise<Turnstile>;

  // Mostra il riquadro dentro l'elemento; onToken riceve il token da inviare con il form
  // (null quando scade o va in errore). compatto: formato stretto e alto (150x140 invece di
  // 300x65), per i telefoni piccoli. Restituisce l'id del riquadro.
  async mostra(
    elemento: HTMLElement,
    chiave: string,
    onToken: (token: string | null) => void,
    compatto = false,
  ) {
    const turnstile = await this.carica();
    return turnstile.render(elemento, {
      sitekey: chiave,
      language: 'it',
      size: compatto ? 'compact' : 'normal',
      callback: (token) => onToken(token),
      'expired-callback': () => onToken(null),
      'error-callback': () => onToken(null),
    });
  }

  // Ogni token vale una volta sola: dopo un invio il riquadro va rifatto.
  async ricomincia(id: string) {
    (await this.carica()).reset(id);
  }

  async togli(id: string) {
    (await this.carica()).remove(id);
  }

  private carica(): Promise<Turnstile> {
    this.caricamento ??= new Promise<Turnstile>((ok, errore) => {
      const finestra = this.document.defaultView as (Window & { turnstile?: Turnstile }) | null;
      const script = this.document.createElement('script');
      script.src = SCRIPT;
      script.async = true;
      script.onload = () => (finestra?.turnstile ? ok(finestra.turnstile) : errore());
      script.onerror = () => errore();
      this.document.head.appendChild(script);
    }).catch((e: unknown) => {
      // Se lo script non arriva (rete), al prossimo tentativo si riprova a caricarlo.
      this.caricamento = undefined;
      throw e;
    });
    return this.caricamento;
  }
}
