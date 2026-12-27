import { DatePipe } from '@angular/common';
import { Component, inject, signal, viewChild } from '@angular/core';
import { RouterLink } from '@angular/router';
import { finalize, timeout } from 'rxjs';
import { AntiRobotComponent } from '../../../components/anti-robot/anti-robot';
import { WaitingComponent } from '../../../components/waiting/waiting';
import { Waiting, MAX_WAIT_MS } from '../../../services/waiting';
import { InfoService } from '../../../services/info.service';
import { ServerError, commonErrorMessage } from '../../../services/error-messages';
import { Member, MemberService } from '../../../services/member.service';

// Area riservata (/admin/soci): elenco dei soci per l'amministrazione.
// Spenta in prod finche' non c'e' il login (AreaRiservata:Attiva). Dove e' accesa, per ora
// chi conosce l'indirizzo vede la lista: su staging solo dati finti.
// Prima della lista c'e' il "non sono un robot": i programmi automatici che girano per i siti
// non svegliano il database (ore gratuite contate). Tappabuchi finche' non c'e' il login.
@Component({
  selector: 'app-members',
  imports: [RouterLink, DatePipe, AntiRobotComponent, WaitingComponent],
  templateUrl: './members.html',
  styleUrl: './members.css',
})
export class MembersPage {
  private readonly memberService = inject(MemberService);

  protected readonly area = signal<'pending' | 'enabled' | 'disabled'>('pending');
  private readonly antiRobot = viewChild(AntiRobotComponent);
  protected readonly antiRobotToken = signal<string | null>(null);

  // null finche' la lista non e' arrivata.
  protected readonly members = signal<Member[] | null>(null);
  protected readonly loading = signal(false);
  protected readonly waiting = new Waiting();
  protected readonly listError = signal<string | null>(null);

  constructor() {
    // Se /api/info non risponde la pagina resta aperta, ma senza chiave il riquadro
    // "non sono un robot" dice che non e' disponibile e la lista non si chiede.
    inject(InfoService)
      .getInfo()
      .subscribe({
        next: (info) => this.area.set(info.reservedArea ? 'enabled' : 'disabled'),
        error: () => this.area.set('enabled'),
      });
  }

  // La prima volta la lista si carica da sola appena il controllo e' superato;
  // dopo un errore si riprova con il pulsante Riprova.
  protected tokenReceived(token: string | null): void {
    this.antiRobotToken.set(token);
    if (token && this.members() === null && !this.loading() && !this.listError()) {
      this.loadMembers();
    }
  }

  protected loadMembers(): void {
    const token = this.antiRobotToken();
    if (!token || this.loading()) return;

    this.loading.set(true);
    this.listError.set(null);
    this.waiting.start();

    this.memberService
      .getMembers(token)
      .pipe(
        timeout(MAX_WAIT_MS),
        finalize(() => {
          this.waiting.stop();
          this.loading.set(false);
        }),
      )
      .subscribe({
        next: (members) => this.members.set(members),
        error: (err) => {
          this.listError.set(errorMessage(err));
          // Il token appena usato non vale piu': il riquadro ne prepara uno nuovo per Riprova.
          this.antiRobot()?.reset();
        },
      });
  }
}

function errorMessage(err: ServerError): string {
  return (
    commonErrorMessage(err) ??
    'Errore nel caricamento della lista dei soci. Riprova tra qualche minuto.'
  );
}
