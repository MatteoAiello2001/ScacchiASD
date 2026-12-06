import { Component, inject, signal, viewChild } from '@angular/core';
import { ActivatedRoute, RouterLink } from '@angular/router';
import { finalize, timeout } from 'rxjs';
import { AntiRobotComponent } from '../../components/anti-robot/anti-robot';
import { AttesaComponent } from '../../components/attesa/attesa';
import { Attesa, TEMPO_MASSIMO_MS } from '../../services/attesa';
import { ErroreServer, messaggioErroreComune } from '../../services/messaggi-errore';
import { SocioService } from '../../services/socio.service';

type Stato =
  | { tipo: 'pronta' }
  | { tipo: 'inCorso' }
  | { tipo: 'confermata'; nome: string; gia: boolean }
  | { tipo: 'nonValido' }
  | { tipo: 'errore'; messaggio: string };

// Forma del codice nel link (43 caratteri, vedi CodiceConferma nel backend): un link rovinato
// si riconosce subito, senza chiedere niente al server.
const FORMATO_CODICE = /^[A-Za-z0-9_-]{43}$/;

// Pagina aperta dal pulsante "Conferma la tua email" (/conferma?codice=...).
// Non conferma da sola all'apertura: antivirus e anteprime aprono i link per controllarli e
// confermerebbero al posto della persona. Serve il "non sono un robot" e il clic sul pulsante.
@Component({
  selector: 'app-conferma',
  imports: [RouterLink, AntiRobotComponent, AttesaComponent],
  templateUrl: './conferma.html',
  styleUrl: './conferma.css',
})
export class ConfermaPage {
  private readonly socioService = inject(SocioService);
  private readonly codice = inject(ActivatedRoute).snapshot.queryParamMap.get('codice') ?? '';

  private readonly antiRobot = viewChild(AntiRobotComponent);
  protected readonly tokenAntiRobot = signal<string | null>(null);

  protected readonly stato = signal<Stato>(
    FORMATO_CODICE.test(this.codice) ? { tipo: 'pronta' } : { tipo: 'nonValido' },
  );
  protected readonly attesa = new Attesa();

  protected conferma(): void {
    const token = this.tokenAntiRobot();
    if (!token || this.stato().tipo === 'inCorso') return;

    this.stato.set({ tipo: 'inCorso' });
    this.attesa.inizia();

    this.socioService
      .confermaEmail(this.codice, token)
      .pipe(
        timeout(TEMPO_MASSIMO_MS),
        finalize(() => this.attesa.ferma()),
      )
      .subscribe({
        next: ({ nome, giaConfermata }) =>
          this.stato.set({ tipo: 'confermata', nome, gia: giaConfermata }),
        error: (err) => {
          this.stato.set(statoDopoErrore(err));
          // Il token appena usato non vale piu': per riprovare il riquadro ne da' uno nuovo.
          this.antiRobot()?.ricomincia();
        },
      });
  }
}

function statoDopoErrore(err: ErroreServer): Stato {
  const comune = messaggioErroreComune(err);
  if (comune) return { tipo: 'errore', messaggio: comune };
  if (err?.status === 404 || err?.status === 400) return { tipo: 'nonValido' };
  return {
    tipo: 'errore',
    messaggio: 'Impossibile confermare l’email in questo momento. Riprova tra qualche minuto.',
  };
}
