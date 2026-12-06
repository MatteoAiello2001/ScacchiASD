import { Component, inject, signal } from '@angular/core';
import { ActivatedRoute, RouterLink } from '@angular/router';
import { finalize, timeout } from 'rxjs';
import { ATTESA_LUNGA_MS, TEMPO_MASSIMO_MS } from '../../services/attesa';
import { SocioService } from '../../services/socio.service';

type Stato =
  | { tipo: 'inCorso' }
  | { tipo: 'confermata'; nome: string; gia: boolean }
  | { tipo: 'nonValido' }
  | { tipo: 'errore' };

// Pagina aperta dal pulsante "Conferma la tua email" (/conferma?codice=...).
// Conferma appena si apre: e' la pagina a confermare, non il link da solo (vedi SociController).
@Component({
  selector: 'app-conferma',
  imports: [RouterLink],
  templateUrl: './conferma.html',
  styleUrl: './conferma.css',
})
export class ConfermaPage {
  private readonly socioService = inject(SocioService);
  private readonly codice = inject(ActivatedRoute).snapshot.queryParamMap.get('codice') ?? '';

  protected readonly stato = signal<Stato>({ tipo: 'inCorso' });
  protected readonly attesaLunga = signal(false);

  constructor() {
    this.conferma();
  }

  protected conferma(): void {
    if (!this.codice) {
      this.stato.set({ tipo: 'nonValido' });
      return;
    }

    this.stato.set({ tipo: 'inCorso' });
    this.attesaLunga.set(false);
    const lunga = setTimeout(() => this.attesaLunga.set(true), ATTESA_LUNGA_MS);

    this.socioService
      .confermaEmail(this.codice)
      .pipe(
        timeout(TEMPO_MASSIMO_MS),
        finalize(() => clearTimeout(lunga)),
      )
      .subscribe({
        next: ({ nome, giaConfermata }) =>
          this.stato.set({ tipo: 'confermata', nome, gia: giaConfermata }),
        error: (err) =>
          this.stato.set({
            tipo: err?.status === 404 || err?.status === 400 ? 'nonValido' : 'errore',
          }),
      });
  }
}
