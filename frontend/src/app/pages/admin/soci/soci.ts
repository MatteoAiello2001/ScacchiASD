import { DatePipe } from '@angular/common';
import { Component, inject, signal, viewChild } from '@angular/core';
import { RouterLink } from '@angular/router';
import { finalize, timeout } from 'rxjs';
import { AntiRobotComponent } from '../../../components/anti-robot/anti-robot';
import { AttesaComponent } from '../../../components/attesa/attesa';
import { Attesa, TEMPO_MASSIMO_MS } from '../../../services/attesa';
import { InfoService } from '../../../services/info.service';
import { ErroreServer, messaggioErroreComune } from '../../../services/messaggi-errore';
import { Socio, SocioService } from '../../../services/socio.service';

// Area riservata (/admin/soci): elenco dei soci per l'amministrazione.
// Spenta in prod finche' non c'e' il login (AreaRiservata:Attiva). Dove e' accesa, per ora
// chi conosce l'indirizzo vede la lista: su staging solo dati finti.
// Prima della lista c'e' il "non sono un robot": i programmi automatici che girano per i siti
// non svegliano il database (ore gratuite contate). Tappabuchi finche' non c'e' il login.
@Component({
  selector: 'app-soci',
  imports: [RouterLink, DatePipe, AntiRobotComponent, AttesaComponent],
  templateUrl: './soci.html',
  styleUrl: './soci.css',
})
export class SociPage {
  private readonly socioService = inject(SocioService);

  protected readonly area = signal<'attesa' | 'attiva' | 'spenta'>('attesa');
  private readonly antiRobot = viewChild(AntiRobotComponent);
  protected readonly tokenAntiRobot = signal<string | null>(null);

  // null finche' la lista non e' arrivata.
  protected readonly soci = signal<Socio[] | null>(null);
  protected readonly caricamento = signal(false);
  protected readonly attesa = new Attesa();
  protected readonly erroreLista = signal<string | null>(null);

  constructor() {
    // Se /api/info non risponde la pagina resta aperta, ma senza chiave il riquadro
    // "non sono un robot" dice che non e' disponibile e la lista non si chiede.
    inject(InfoService)
      .getInfo()
      .subscribe({
        next: (info) => this.area.set(info.areaRiservata ? 'attiva' : 'spenta'),
        error: () => this.area.set('attiva'),
      });
  }

  // La prima volta la lista si carica da sola appena il controllo e' superato;
  // dopo un errore si riprova con il pulsante Riprova.
  protected tokenRicevuto(token: string | null): void {
    this.tokenAntiRobot.set(token);
    if (token && this.soci() === null && !this.caricamento() && !this.erroreLista()) {
      this.caricaSoci();
    }
  }

  protected caricaSoci(): void {
    const token = this.tokenAntiRobot();
    if (!token || this.caricamento()) return;

    this.caricamento.set(true);
    this.erroreLista.set(null);
    this.attesa.inizia();

    this.socioService
      .getSoci(token)
      .pipe(
        timeout(TEMPO_MASSIMO_MS),
        finalize(() => {
          this.attesa.ferma();
          this.caricamento.set(false);
        }),
      )
      .subscribe({
        next: (soci) => this.soci.set(soci),
        error: (err) => {
          this.erroreLista.set(messaggioErrore(err));
          // Il token appena usato non vale piu': il riquadro ne prepara uno nuovo per Riprova.
          this.antiRobot()?.ricomincia();
        },
      });
  }
}

function messaggioErrore(err: ErroreServer): string {
  return (
    messaggioErroreComune(err) ??
    'Errore nel caricamento della lista dei soci. Riprova tra qualche minuto.'
  );
}
