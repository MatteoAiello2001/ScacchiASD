import { Component, inject, signal, viewChild } from '@angular/core';
import { ActivatedRoute, RouterLink } from '@angular/router';
import { finalize, timeout } from 'rxjs';
import { AntiRobotComponent } from '../../components/anti-robot/anti-robot';
import { ATTESA_LUNGA_MS, TEMPO_MASSIMO_MS } from '../../services/attesa';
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
  imports: [RouterLink, AntiRobotComponent],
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
  protected readonly attesaLunga = signal(false);

  protected conferma(): void {
    const token = this.tokenAntiRobot();
    if (!token || this.stato().tipo === 'inCorso') return;

    this.stato.set({ tipo: 'inCorso' });
    this.attesaLunga.set(false);
    const lunga = setTimeout(() => this.attesaLunga.set(true), ATTESA_LUNGA_MS);

    this.socioService
      .confermaEmail(this.codice, token)
      .pipe(
        timeout(TEMPO_MASSIMO_MS),
        finalize(() => clearTimeout(lunga)),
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

function statoDopoErrore(err: {
  status?: number;
  error?: { errors?: Record<string, unknown> };
}): Stato {
  if (err?.status === 404) return { tipo: 'nonValido' };
  if (err?.status === 400 && err.error?.errors?.['TokenAntiRobot']) {
    return { tipo: 'errore', messaggio: 'Verifica "non sono un robot" non superata. Riprova.' };
  }
  if (err?.status === 400) return { tipo: 'nonValido' };
  if (err?.status === 429) {
    return {
      tipo: 'errore',
      messaggio: 'Troppi tentativi da questa connessione. Riprova tra un’ora.',
    };
  }
  return {
    tipo: 'errore',
    messaggio: 'Impossibile confermare l’email in questo momento. Riprova tra qualche minuto.',
  };
}
