import { Component, inject, signal } from '@angular/core';
import { RouterLink } from '@angular/router';
import { finalize, timeout } from 'rxjs';
import { ATTESA_LUNGA_MS, TEMPO_MASSIMO_MS } from '../../../services/attesa';
import { Socio, SocioService } from '../../../services/socio.service';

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
  protected readonly attesaLunga = signal(false);
  protected readonly erroreLista = signal<string | null>(null);

  constructor() {
    this.caricaSoci();
  }

  protected caricaSoci(): void {
    this.caricamento.set(true);
    this.erroreLista.set(null);
    this.attesaLunga.set(false);
    const lunga = setTimeout(() => this.attesaLunga.set(true), ATTESA_LUNGA_MS);

    this.socioService
      .getSoci()
      .pipe(
        timeout(TEMPO_MASSIMO_MS),
        finalize(() => {
          clearTimeout(lunga);
          this.caricamento.set(false);
        }),
      )
      .subscribe({
        next: (soci) => this.soci.set(soci),
        error: () => this.erroreLista.set('Errore nel caricamento della lista dei soci.'),
      });
  }
}
