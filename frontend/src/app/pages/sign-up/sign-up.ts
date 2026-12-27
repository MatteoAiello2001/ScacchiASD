import { Component, inject, signal, viewChild } from '@angular/core';
import { FormsModule } from '@angular/forms';
import { finalize, timeout } from 'rxjs';
import { AntiRobotComponent } from '../../components/anti-robot/anti-robot';
import { WaitingComponent } from '../../components/waiting/waiting';
import { Waiting, MAX_WAIT_MS } from '../../services/waiting';
import { ServerError, commonErrorMessage } from '../../services/error-messages';
import { MemberService } from '../../services/member.service';

// Stessa regola del server (MemberName.cs): il nome finisce nell'email, quindi solo lettere
// (anche accentate), spazi, apostrofi e trattini. Qui serve solo a dirlo subito, decide il server.
const NAME_PATTERN = /^\p{L}[\p{L}\p{M} '’-]*$/u;
const NAME_ERROR = 'Il nome può contenere solo lettere, spazi, apostrofi e trattini.';

// Pagina pubblica: e' la prima cosa che vede chi apre il sito.
// Protezioni contro chi vuole usarla per mandare email a raffica: riquadro "non sono un robot"
// (Cloudflare Turnstile) e limite di richieste per indirizzo sul server.
@Component({
  selector: 'app-sign-up',
  imports: [FormsModule, AntiRobotComponent, WaitingComponent],
  templateUrl: './sign-up.html',
  styleUrl: './sign-up.css',
})
export class SignUpPage {
  private readonly memberService = inject(MemberService);

  protected readonly fullNameMaxLength = 200;
  protected readonly emailMaxLength = 254;

  private readonly antiRobot = viewChild.required(AntiRobotComponent);
  protected readonly antiRobotToken = signal<string | null>(null);

  protected readonly sending = signal(false);
  protected readonly waiting = new Waiting();
  protected readonly sendError = signal<string | null>(null);
  // Esito dopo il salvataggio: se l'email e' partita oppure no.
  protected readonly result = signal<{ text: string; ok: boolean } | null>(null);

  protected newFullName = '';
  protected newEmail = '';

  protected addMember(): void {
    const fullName = this.newFullName.trim();
    const email = this.newEmail.trim();
    const token = this.antiRobotToken();
    if (!fullName || !email || !token || this.sending()) return;

    this.result.set(null);
    if (!NAME_PATTERN.test(fullName)) {
      // Il token non e' stato usato: resta valido per il prossimo tentativo.
      this.sendError.set(NAME_ERROR);
      return;
    }

    this.sending.set(true);
    this.sendError.set(null);
    this.waiting.start();

    this.memberService
      .createMember(fullName, email, token)
      .pipe(
        timeout(MAX_WAIT_MS),
        finalize(() => {
          this.waiting.stop();
          this.sending.set(false);
          // Il token vale una volta sola: dopo ogni invio il riquadro riparte.
          this.antiRobot().reset();
        }),
      )
      .subscribe({
        next: ({ emailSent }) => {
          if (emailSent) {
            this.result.set({
              text:
                `La richiesta iscrizione del socio ${fullName} è stata ricevuta. ` +
                `Devi aver ricevuto una email all'indirizzo ${email} ` +
                `dove devi confermare la richiesta di iscrizione.`,
              ok: true,
            });
            this.newFullName = '';
            this.newEmail = '';
            return;
          }
          // Nome ed email restano nei campi: per riprovare basta cliccare di nuovo Aggiungi.
          this.result.set({
            text:
              `La richiesta iscrizione del socio ${fullName} è stata ricevuta, ` +
              `ma non siamo riusciti a inviare l'email di conferma. ` +
              `Riprova tra qualche minuto cliccando di nuovo Aggiungi ` +
              `(al massimo 3 volte al giorno con la stessa email).`,
            ok: false,
          });
        },
        // Nome ed email restano nei campi: basta cliccare di nuovo Aggiungi.
        error: (err) => this.sendError.set(errorMessage(err)),
      });
  }
}

function errorMessage(err: ServerError): string {
  const common = commonErrorMessage(err);
  if (common) return common;
  if (err?.status === 400 && err.error?.errors?.['FullName']) return NAME_ERROR;
  if (err?.status === 400) {
    return 'Controlla i dati: il nome è obbligatorio e l’email deve essere valida.';
  }
  return 'Impossibile salvare il socio. Riprova.';
}
