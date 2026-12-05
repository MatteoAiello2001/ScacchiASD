import { Component, computed, inject, signal } from '@angular/core';
import { toSignal } from '@angular/core/rxjs-interop';
import { NavigationEnd, Router, RouterLink, RouterOutlet } from '@angular/router';
import { catchError, filter, finalize, map, of, timeout } from 'rxjs';
import { InfoService } from './services/info.service';
import { StatoService } from './services/stato.service';

// Il database gratuito di Azure va in pausa dopo un'ora senza uso e ci mette fino a circa
// un minuto a svegliarsi: la schermata "Caricamento app" aspetta al massimo 1 minuto.
const TEMPO_MASSIMO_MS = 60_000;
// La schermata compare solo se il caricamento supera mezzo secondo (niente sfarfallio
// quando il database e' gia' sveglio).
const MOSTRA_DOPO_MS = 500;
// Dopo un po' di attesa cambia il messaggio, per far capire che sta ancora lavorando.
const ATTESA_LUNGA_MS = 10_000;

@Component({
  selector: 'app-root',
  imports: [RouterOutlet, RouterLink],
  templateUrl: './app.html',
  styleUrl: './app.css',
})
export class App {
  private readonly statoService = inject(StatoService);

  // Se /api/info non risponde l'header resta senza scritte: il resto del sito funziona.
  private readonly info = toSignal(
    inject(InfoService)
      .getInfo()
      .pipe(catchError(() => of(null))),
    { initialValue: null },
  );

  // Scritta gialla solo fuori da prod (DEVELOPMENT, STAGING).
  protected readonly ambiente = computed(() => {
    const ambiente = this.info()?.ambiente;
    return ambiente && ambiente !== 'Production' ? ambiente : null;
  });

  protected readonly versione = computed(() => this.info()?.versione ?? '');

  // Nell'area riservata il link "Area riservata" in fondo non serve (c'e' gia' "Torna al modulo").
  private readonly router = inject(Router);
  protected readonly inAreaRiservata = toSignal(
    this.router.events.pipe(
      filter((e) => e instanceof NavigationEnd),
      map(() => this.router.url.startsWith('/admin')),
    ),
    { initialValue: false },
  );

  // Schermata "Caricamento app": l'app compare solo quando il database e' pronto.
  protected readonly pronto = signal(false);
  protected readonly mostraCaricamento = signal(false);
  protected readonly attesaLunga = signal(false);
  protected readonly erroreAvvio = signal(false);

  constructor() {
    this.avvia();
  }

  protected avvia(): void {
    this.erroreAvvio.set(false);
    this.attesaLunga.set(false);
    const mostra = setTimeout(() => this.mostraCaricamento.set(true), MOSTRA_DOPO_MS);
    const lunga = setTimeout(() => this.attesaLunga.set(true), ATTESA_LUNGA_MS);

    this.statoService
      .attendiServizio()
      .pipe(
        timeout(TEMPO_MASSIMO_MS),
        finalize(() => {
          clearTimeout(mostra);
          clearTimeout(lunga);
        }),
      )
      .subscribe({
        next: () => this.pronto.set(true),
        error: () => {
          this.mostraCaricamento.set(true);
          this.erroreAvvio.set(true);
        },
      });
  }
}
