import { Component, inject, signal, viewChild } from '@angular/core';
import { ActivatedRoute, RouterLink } from '@angular/router';
import { finalize, timeout } from 'rxjs';
import { AntiRobotComponent } from '../../components/anti-robot/anti-robot';
import { WaitingComponent } from '../../components/waiting/waiting';
import { Waiting, MAX_WAIT_MS } from '../../services/waiting';
import { ServerError, commonErrorMessage } from '../../services/error-messages';
import { MemberService } from '../../services/member.service';

type State =
  | { type: 'ready' }
  | { type: 'inProgress' }
  | { type: 'confirmed'; fullName: string; already: boolean }
  | { type: 'invalid' }
  | { type: 'error'; message: string };

// Forma del codice nel link (43 caratteri, vedi ConfirmationCode nel backend): un link rovinato
// si riconosce subito, senza chiedere niente al server.
const CODE_FORMAT = /^[A-Za-z0-9_-]{43}$/;

// Pagina aperta dal pulsante "Conferma la tua email" (/conferma?codice=...).
// Non conferma da sola all'apertura: antivirus e anteprime aprono i link per controllarli e
// confermerebbero al posto della persona. Serve il "non sono un robot" e il clic sul pulsante.
@Component({
  selector: 'app-confirm-email',
  imports: [RouterLink, AntiRobotComponent, WaitingComponent],
  templateUrl: './confirm-email.html',
  styleUrl: './confirm-email.css',
})
export class ConfirmEmailPage {
  private readonly memberService = inject(MemberService);
  private readonly code = inject(ActivatedRoute).snapshot.queryParamMap.get('codice') ?? '';

  private readonly antiRobot = viewChild(AntiRobotComponent);
  protected readonly antiRobotToken = signal<string | null>(null);

  protected readonly state = signal<State>(
    CODE_FORMAT.test(this.code) ? { type: 'ready' } : { type: 'invalid' },
  );
  protected readonly waiting = new Waiting();

  protected confirm(): void {
    const token = this.antiRobotToken();
    if (!token || this.state().type === 'inProgress') return;

    this.state.set({ type: 'inProgress' });
    this.waiting.start();

    this.memberService
      .confirmEmail(this.code, token)
      .pipe(
        timeout(MAX_WAIT_MS),
        finalize(() => this.waiting.stop()),
      )
      .subscribe({
        next: ({ fullName, alreadyConfirmed }) =>
          this.state.set({ type: 'confirmed', fullName, already: alreadyConfirmed }),
        error: (err) => {
          this.state.set(stateAfterError(err));
          // Il token appena usato non vale piu': per riprovare il riquadro ne da' uno nuovo.
          this.antiRobot()?.reset();
        },
      });
  }
}

function stateAfterError(err: ServerError): State {
  const common = commonErrorMessage(err);
  if (common) return { type: 'error', message: common };
  if (err?.status === 404 || err?.status === 400) return { type: 'invalid' };
  return {
    type: 'error',
    message: 'Impossibile confermare l’email in questo momento. Riprova tra qualche minuto.',
  };
}
