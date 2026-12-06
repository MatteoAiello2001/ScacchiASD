import { Component, inject, signal, viewChild } from '@angular/core';
import { FormsModule } from '@angular/forms';
import { finalize, timeout } from 'rxjs';
import { AntiRobotComponent } from '../../components/anti-robot/anti-robot';
import { ATTESA_LUNGA_MS, TEMPO_MASSIMO_MS } from '../../services/attesa';
import { SocioService } from '../../services/socio.service';

// Pagina pubblica: e' la prima cosa che vede chi apre il sito.
// Protezioni contro chi vuole usarla per mandare email a raffica: riquadro "non sono un robot"
// (Cloudflare Turnstile) e limite di richieste per indirizzo sul server.
@Component({
  selector: 'app-iscrizione',
  imports: [FormsModule, AntiRobotComponent],
  templateUrl: './iscrizione.html',
  styleUrl: './iscrizione.css',
})
export class IscrizionePage {
  private readonly socioService = inject(SocioService);

  protected readonly nomeMaxLength = 200;
  protected readonly emailMaxLength = 254;

  private readonly antiRobot = viewChild.required(AntiRobotComponent);
  protected readonly tokenAntiRobot = signal<string | null>(null);

  protected readonly invioInCorso = signal(false);
  protected readonly attesaLunga = signal(false);
  protected readonly erroreInvio = signal<string | null>(null);
  // Esito dopo il salvataggio: se l'email e' partita oppure no.
  protected readonly esito = signal<{ testo: string; ok: boolean } | null>(null);

  protected nuovoNome = '';
  protected nuovaEmail = '';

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
          // Il token vale una volta sola: dopo ogni invio il riquadro riparte.
          this.antiRobot().ricomincia();
        }),
      )
      .subscribe({
        next: ({ emailInviata }) => {
          if (emailInviata) {
            this.esito.set({
              testo:
                `La richiesta iscrizione del socio ${nome} è stata ricevuta. ` +
                `Devi aver ricevuto una email all'indirizzo ${email} ` +
                `dove devi confermare la richiesta di iscrizione.`,
              ok: true,
            });
            this.nuovoNome = '';
            this.nuovaEmail = '';
            return;
          }
          // Nome ed email restano nei campi: per riprovare basta cliccare di nuovo Aggiungi.
          this.esito.set({
            testo:
              `La richiesta iscrizione del socio ${nome} è stata ricevuta, ` +
              `ma non siamo riusciti a inviare l'email di conferma. ` +
              `Riprova tra qualche minuto cliccando di nuovo Aggiungi ` +
              `(al massimo 3 volte al giorno con la stessa email).`,
            ok: false,
          });
        },
        // Nome ed email restano nei campi: basta cliccare di nuovo Aggiungi.
        error: (err) => this.erroreInvio.set(messaggioErrore(err)),
      });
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
