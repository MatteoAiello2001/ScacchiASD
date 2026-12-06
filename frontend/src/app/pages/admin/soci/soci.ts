import { DatePipe } from '@angular/common';
import { Component, inject, signal } from '@angular/core';
import { RouterLink } from '@angular/router';
import { finalize, timeout } from 'rxjs';
import { ATTESA_LUNGA_MS, TEMPO_MASSIMO_MS } from '../../../services/attesa';
import { InfoService } from '../../../services/info.service';
import { Socio, SocioService } from '../../../services/socio.service';

// Area riservata (/admin/soci): elenco dei soci per l'amministrazione.
// Spenta in prod finche' non c'e' il login (AreaRiservata:Attiva). Dove e' accesa, per ora
// chi conosce l'indirizzo vede la lista: su staging solo dati finti.
@Component({
  selector: 'app-soci',
  imports: [RouterLink, DatePipe],
  templateUrl: './soci.html',
  styleUrl: './soci.css',
})
export class SociPage {
  private readonly socioService = inject(SocioService);

  protected readonly disattivata = signal(false);
  protected readonly soci = signal<Socio[]>([]);
  protected readonly caricamento = signal(true);
  protected readonly attesaLunga = signal(false);
  protected readonly erroreLista = signal<string | null>(null);

  constructor() {
    // Se /api/info non risponde si prova comunque: decide il server.
    inject(InfoService)
      .getInfo()
      .subscribe({
        next: (info) => (info.areaRiservata ? this.caricaSoci() : this.disattivata.set(true)),
        error: () => this.caricaSoci(),
      });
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
