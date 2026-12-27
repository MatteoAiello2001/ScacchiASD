import { DOCUMENT } from '@angular/common';
import { Injectable, inject } from '@angular/core';

// Riquadro "non sono un robot" di Cloudflare Turnstile (gratuito, senza Google).
// Lo script di Cloudflare si carica solo quando una pagina mostra il riquadro (il form).
const SCRIPT = 'https://challenges.cloudflare.com/turnstile/v0/api.js?render=explicit';

interface Turnstile {
  render(
    element: HTMLElement,
    options: {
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
  private loading?: Promise<Turnstile>;

  // Mostra il riquadro dentro l'elemento; onToken riceve il token da inviare con il form
  // (null quando scade o va in errore). compact: formato stretto e alto (150x140 invece di
  // 300x65), per i telefoni piccoli. Restituisce l'id del riquadro.
  async show(
    element: HTMLElement,
    siteKey: string,
    onToken: (token: string | null) => void,
    compact = false,
  ) {
    const turnstile = await this.load();
    return turnstile.render(element, {
      sitekey: siteKey,
      language: 'it',
      size: compact ? 'compact' : 'normal',
      callback: (token) => onToken(token),
      'expired-callback': () => onToken(null),
      'error-callback': () => onToken(null),
    });
  }

  // Ogni token vale una volta sola: dopo un invio il riquadro va rifatto.
  async reset(id: string) {
    (await this.load()).reset(id);
  }

  async remove(id: string) {
    (await this.load()).remove(id);
  }

  private load(): Promise<Turnstile> {
    this.loading ??= new Promise<Turnstile>((resolve, reject) => {
      const win = this.document.defaultView as (Window & { turnstile?: Turnstile }) | null;
      const script = this.document.createElement('script');
      script.src = SCRIPT;
      script.async = true;
      script.onload = () => (win?.turnstile ? resolve(win.turnstile) : reject());
      script.onerror = () => reject();
      this.document.head.appendChild(script);
    }).catch((e: unknown) => {
      // Se lo script non arriva (rete), al prossimo tentativo si riprova a caricarlo.
      this.loading = undefined;
      throw e;
    });
    return this.loading;
  }
}
