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
const LARGHEZZA_NORMALE = 300;

// Riquadro "non sono un robot" (Cloudflare Turnstile), lo stesso per form di iscrizione,
// conferma dell'email e lista dei soci: prima di toccare il database il server vuole il token.
// Uso: <app-anti-robot (token)="..." />; il token arriva quando il controllo e' superato
// (null quando scade). Dopo ogni invio la pagina chiama ricomincia(): ogni token vale una volta.
@Component({
  selector: 'app-anti-robot',
  templateUrl: './anti-robot.html',
  styleUrl: './anti-robot.css',
})
export class AntiRobotComponent {
  private readonly antiRobot = inject(AntiRobotService);

  readonly token = output<string | null>();

  // undefined mentre /api/info risponde; '' se manca la chiave o /api/info non risponde.
  private readonly chiave = toSignal(
    inject(InfoService)
      .getInfo()
      .pipe(
        map((info) => info.chiaveAntiRobot ?? ''),
        catchError(() => of('')),
      ),
  );
  protected readonly nonDisponibile = computed(() => this.chiave() === '');
  protected readonly erroreCaricamento = signal(false);

  private readonly riquadro = viewChild.required<ElementRef<HTMLElement>>('riquadro');
  private id: string | null = null;
  private distrutto = false;

  constructor() {
    // Il riquadro compare appena si conosce la chiave.
    effect(() => {
      const chiave = this.chiave();
      if (!chiave || this.id) return;
      const elemento = this.riquadro().nativeElement;
      this.antiRobot
        .mostra(
          elemento,
          chiave,
          (token) => this.token.emit(token),
          elemento.clientWidth < LARGHEZZA_NORMALE,
        )
        .then((id) => {
          this.id = id;
          // Pagina chiusa prima che il riquadro fosse pronto: lo si toglie subito.
          if (this.distrutto) void this.antiRobot.togli(id);
        })
        .catch(() => this.erroreCaricamento.set(true));
    });

    inject(DestroyRef).onDestroy(() => {
      this.distrutto = true;
      if (this.id) void this.antiRobot.togli(this.id);
    });
  }

  // Il token appena usato non vale piu': il riquadro riparte e ne dara' uno nuovo.
  ricomincia(): void {
    this.token.emit(null);
    if (this.id) void this.antiRobot.ricomincia(this.id);
  }
}
