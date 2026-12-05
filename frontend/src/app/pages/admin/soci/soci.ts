import { Component, inject, signal } from '@angular/core';
import { RouterLink } from '@angular/router';
import { finalize, timeout } from 'rxjs';
import { Socio, SocioService } from '../../../services/socio.service';

// Rete di sicurezza: di norma il database e' gia' sveglio (lo sveglia la schermata
// "Caricamento app"), ma se non risponde la chiamata aspetta fino a 1 minuto prima dell'errore.
const TEMPO_MASSIMO_MS = 60_000;

// Area riservata (/admin/soci): elenco dei soci per l'amministrazione.
// Nessun link dal sito pubblico. ATTENZIONE: finche' non c'e' il login chi conosce
// l'indirizzo vede la lista, quindi niente dati veri.
@Component({
  selector: 'app-soci',
  imports: [RouterLink],
  templateUrl: './soci.html',
  styleUrl: './soci.css',
})
export class SociPage {
  private readonly socioService = inject(SocioService);

  protected readonly soci = signal<Socio[]>([]);
  protected readonly caricamento = signal(true);
  protected readonly erroreLista = signal<string | null>(null);

  constructor() {
    this.caricaSoci();
  }

  protected caricaSoci(): void {
    this.caricamento.set(true);
    this.erroreLista.set(null);

    this.socioService
      .getSoci()
      .pipe(
        timeout(TEMPO_MASSIMO_MS),
        finalize(() => this.caricamento.set(false)),
      )
      .subscribe({
        next: (soci) => this.soci.set(soci),
        error: () => this.erroreLista.set('Errore nel caricamento della lista dei soci.'),
      });
  }
}
