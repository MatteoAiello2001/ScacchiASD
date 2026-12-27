import { Component, computed, inject } from '@angular/core';
import { toSignal } from '@angular/core/rxjs-interop';
import { NavigationEnd, Router, RouterLink, RouterOutlet } from '@angular/router';
import { catchError, filter, map, of } from 'rxjs';
import { InfoService } from './services/info.service';

// Il sito si apre subito, senza toccare il database: lo svegliano solo le pagine che ne hanno
// bisogno (salvataggio dal form, lista dei soci), con la loro attesa.
@Component({
  selector: 'app-root',
  imports: [RouterOutlet, RouterLink],
  templateUrl: './app.html',
  styleUrl: './app.css',
})
export class App {
  // Se /api/info non risponde l'header resta senza scritte: il resto del sito funziona.
  private readonly info = toSignal(
    inject(InfoService)
      .getInfo()
      .pipe(catchError(() => of(null))),
    { initialValue: null },
  );

  // Scritta gialla solo fuori da prod (DEVELOPMENT, STAGING).
  protected readonly environment = computed(() => {
    const environment = this.info()?.environment;
    return environment && environment !== 'Production' ? environment : null;
  });

  protected readonly version = computed(() => this.info()?.version ?? '');

  // Link all'area riservata solo dove e' attiva (spenta in prod finche' non c'e' il login).
  protected readonly reservedArea = computed(() => this.info()?.reservedArea ?? false);

  // Nell'area riservata il link "Area riservata" in fondo non serve (c'e' gia' "Torna al modulo").
  private readonly router = inject(Router);
  protected readonly inReservedArea = toSignal(
    this.router.events.pipe(
      filter((e) => e instanceof NavigationEnd),
      map(() => this.router.url.startsWith('/admin')),
    ),
    { initialValue: false },
  );
}
