import {
  Component,
  DestroyRef,
  ElementRef,
  computed,
  effect,
  inject,
  output,
  signal,
  viewChild,
} from '@angular/core';
import { toSignal } from '@angular/core/rxjs-interop';
import { catchError, map, of } from 'rxjs';
import { AntiRobotService } from '../../services/anti-robot.service';
import { InfoService } from '../../services/info.service';

// Larghezza del riquadro normale di Cloudflare: se lo spazio e' meno, si usa quello compatto
// (telefoni stretti, es. 320px: tolti i margini della pagina restano circa 250px).
const NORMAL_WIDTH = 300;

// Riquadro "non sono un robot" (Cloudflare Turnstile), lo stesso per form di iscrizione,
// conferma dell'email e lista dei soci: prima di toccare il database il server vuole il token.
// Uso: <app-anti-robot (token)="..." />; il token arriva quando il controllo e' superato
// (null quando scade). Dopo ogni invio la pagina chiama reset(): ogni token vale una volta.
@Component({
  selector: 'app-anti-robot',
  templateUrl: './anti-robot.html',
  styleUrl: './anti-robot.css',
})
export class AntiRobotComponent {
  private readonly antiRobot = inject(AntiRobotService);

  readonly token = output<string | null>();

  // undefined mentre /api/info risponde; '' se manca la chiave o /api/info non risponde.
  private readonly siteKey = toSignal(
    inject(InfoService)
      .getInfo()
      .pipe(
        map((info) => info.antiRobotKey ?? ''),
        catchError(() => of('')),
      ),
  );
  protected readonly unavailable = computed(() => this.siteKey() === '');
  protected readonly loadError = signal(false);

  private readonly widget = viewChild.required<ElementRef<HTMLElement>>('widget');
  private id: string | null = null;
  private destroyed = false;

  constructor() {
    // Il riquadro compare appena si conosce la chiave.
    effect(() => {
      const siteKey = this.siteKey();
      if (!siteKey || this.id) return;
      const element = this.widget().nativeElement;
      this.antiRobot
        .show(
          element,
          siteKey,
          (token) => this.token.emit(token),
          element.clientWidth < NORMAL_WIDTH,
        )
        .then((id) => {
          this.id = id;
          // Pagina chiusa prima che il riquadro fosse pronto: lo si toglie subito.
          if (this.destroyed) void this.antiRobot.remove(id);
        })
        .catch(() => this.loadError.set(true));
    });

    inject(DestroyRef).onDestroy(() => {
      this.destroyed = true;
      if (this.id) void this.antiRobot.remove(this.id);
    });
  }

  // Il token appena usato non vale piu': il riquadro riparte e ne dara' uno nuovo.
  reset(): void {
    this.token.emit(null);
    if (this.id) void this.antiRobot.reset(this.id);
  }
}
