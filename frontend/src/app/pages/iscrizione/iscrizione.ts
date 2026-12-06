import {
  Component,
  DestroyRef,
  ElementRef,
  computed,
  effect,
  inject,
  signal,
  viewChild,
} from '@angular/core';
import { toSignal } from '@angular/core/rxjs-interop';
import { FormsModule } from '@angular/forms';
import { catchError, finalize, of, timeout } from 'rxjs';
import { AntiRobotService } from '../../services/anti-robot.service';
import { ATTESA_LUNGA_MS, TEMPO_MASSIMO_MS } from '../../services/attesa';
import { InfoService } from '../../services/info.service';
import { SocioService } from '../../services/socio.service';

// Pagina pubblica: e' la prima cosa che vede chi apre il sito.
// Protezioni contro chi vuole usarla per mandare email a raffica: riquadro "non sono un robot"
// (Cloudflare Turnstile) e limite di richieste per indirizzo sul server.
@Component({
  selector: 'app-iscrizione',
  imports: [FormsModule],
  templateUrl: './iscrizione.html',
  styleUrl: './iscrizione.css',
})
export class IscrizionePage {
  private readonly socioService = inject(SocioService);
  private readonly antiRobot = inject(AntiRobotService);

  protected readonly nomeMaxLength = 200;
  protected readonly emailMaxLength = 254;

  private readonly info = toSignal(
    inject(InfoService)
      .getInfo()
      .pipe(catchError(() => of(null))),
    { initialValue: null },
  );
  private readonly chiaveAntiRobot = computed(() => this.info()?.chiaveAntiRobot ?? '');
  // Senza chiave (server non configurato) il form non si puo' inviare.
  protected readonly antiRobotMancante = computed(
    () => this.info() !== null && !this.chiaveAntiRobot(),
  );

  private readonly riquadro = viewChild<ElementRef<HTMLElement>>('antiRobot');
  private idRiquadro: string | null = null;
  protected readonly tokenAntiRobot = signal<string | null>(null);
  protected readonly erroreAntiRobot = signal(false);

  protected readonly invioInCorso = signal(false);
  protected readonly attesaLunga = signal(false);
  protected readonly erroreInvio = signal<string | null>(null);
  // Esito dopo il salvataggio: se l'email e' partita oppure no.
  protected readonly esito = signal<{ testo: string; ok: boolean } | null>(null);

  protected nuovoNome = '';
  protected nuovaEmail = '';

  constructor() {
    // Il riquadro compare appena si conosce la chiave (da /api/info).
    effect(() => {
      const elemento = this.riquadro()?.nativeElement;
      const chiave = this.chiaveAntiRobot();
      if (!elemento || !chiave || this.idRiquadro) return;
      this.antiRobot
        .mostra(elemento, chiave, (token) => this.tokenAntiRobot.set(token))
        .then((id) => (this.idRiquadro = id))
        .catch(() => this.erroreAntiRobot.set(true));
    });

    inject(DestroyRef).onDestroy(() => {
      if (this.idRiquadro) void this.antiRobot.togli(this.idRiquadro);
    });
  }

  protected aggiungiSocio(): void {
    const nome = this.nuovoNome.trim();
    const email = this.nuovaEmail.trim();
    const token = this.tokenAntiRobot();
    if (!nome || !email || !token || this.invioInCorso()) return;

    this.invioInCorso.set(true);
    this.erroreInvio.set(null);
    this.esito.set(null);
    this.attesaLunga.set(false);
    const lunga = setTimeout(() => this.attesaLunga.set(true), ATTESA_LUNGA_MS);

    this.socioService
      .creaSocio(nome, email, token)
      .pipe(
        timeout(TEMPO_MASSIMO_MS),
        finalize(() => {
          clearTimeout(lunga);
          this.invioInCorso.set(false);
          this.ricominciaAntiRobot();
        }),
      )
      .subscribe({
        next: ({ emailInviata }) => {
          this.esito.set(
            emailInviata
              ? {
                  testo:
                    `La richiesta iscrizione del socio ${nome} è stata ricevuta. ` +
                    `Devi aver ricevuto una email all'indirizzo ${email} ` +
                    `dove devi confermare la richiesta di iscrizione.`,
                  ok: true,
                }
              : {
                  testo:
                    `La richiesta iscrizione del socio ${nome} è stata ricevuta, ` +
                    `ma non siamo riusciti a inviare l'email di conferma.`,
                  ok: false,
                },
          );
          this.nuovoNome = '';
          this.nuovaEmail = '';
        },
        // Nome ed email restano nei campi: basta cliccare di nuovo Aggiungi.
        error: (err) => this.erroreInvio.set(messaggioErrore(err)),
      });
  }

  // Il token vale una volta sola: dopo ogni invio il riquadro riparte.
  private ricominciaAntiRobot(): void {
    this.tokenAntiRobot.set(null);
    if (this.idRiquadro) void this.antiRobot.ricomincia(this.idRiquadro);
  }
}

function messaggioErrore(err: {
  status?: number;
  error?: { errors?: Record<string, unknown>; detail?: string };
}): string {
  if (err?.status === 429) {
    // Limite per indirizzo email (con spiegazione dal server) o per connessione.
    return err.error?.detail ?? 'Troppe richieste da questa connessione. Riprova tra un’ora.';
  }
  if (err?.status === 400 && err.error?.errors?.['TokenAntiRobot']) {
    return 'Verifica "non sono un robot" non superata. Riprova.';
  }
  if (err?.status === 400) {
    return 'Controlla i dati: il nome è obbligatorio e l’email deve essere valida.';
  }
  return 'Impossibile salvare il socio. Riprova.';
}
