import { Component, WritableSignal, inject, signal } from '@angular/core';
import { FormsModule } from '@angular/forms';
import { finalize, timeout } from 'rxjs';
import { Socio, SocioService } from '../../services/socio.service';

// Il database gratuito di Azure va in pausa dopo un'ora senza uso e ci mette fino a circa
// un minuto a svegliarsi: le chiamate aspettano fino a 1 minuto prima di dare errore.
const TEMPO_MASSIMO_MS = 60_000;
// Dopo qualche secondo di attesa si avvisa che il database si sta svegliando.
const AVVISO_ATTESA_MS = 3_000;

@Component({
  selector: 'app-soci',
  imports: [FormsModule],
  templateUrl: './soci.html',
  styleUrl: './soci.css',
})
export class SociPage {
  private readonly socioService = inject(SocioService);

  protected readonly nomeMaxLength = 200;
  protected readonly soci = signal<Socio[]>([]);

  protected readonly caricamento = signal(true);
  protected readonly caricamentoLungo = signal(false);
  protected readonly erroreLista = signal<string | null>(null);

  protected readonly invioInCorso = signal(false);
  protected readonly invioLungo = signal(false);
  protected readonly erroreInvio = signal<string | null>(null);

  protected nuovoNome = '';

  constructor() {
    this.caricaSoci();
  }

  protected caricaSoci(): void {
    this.caricamento.set(true);
    this.erroreLista.set(null);
    const avviso = this.avvisoDopoAttesa(this.caricamentoLungo);

    this.socioService
      .getSoci()
      .pipe(
        timeout(TEMPO_MASSIMO_MS),
        finalize(() => {
          clearTimeout(avviso);
          this.caricamento.set(false);
          this.caricamentoLungo.set(false);
        }),
      )
      .subscribe({
        next: (soci) => this.soci.set(soci),
        error: () => this.erroreLista.set('Errore nel caricamento della lista dei soci.'),
      });
  }

  protected aggiungiSocio(): void {
    const nome = this.nuovoNome.trim();
    if (!nome || this.invioInCorso()) return;

    this.invioInCorso.set(true);
    this.erroreInvio.set(null);
    const avviso = this.avvisoDopoAttesa(this.invioLungo);

    this.socioService
      .creaSocio(nome)
      .pipe(
        timeout(TEMPO_MASSIMO_MS),
        finalize(() => {
          clearTimeout(avviso);
          this.invioInCorso.set(false);
          this.invioLungo.set(false);
        }),
      )
      .subscribe({
        next: (socio) => {
          // Il socio salvato entra subito nella lista, in ordine alfabetico come la restituisce il backend.
          this.soci.update((lista) =>
            [...lista, socio].sort((a, b) => a.nome.localeCompare(b.nome, 'it')),
          );
          this.nuovoNome = '';
        },
        // Il nome resta nel campo: basta cliccare di nuovo Aggiungi.
        error: () => this.erroreInvio.set('Impossibile salvare il socio. Riprova.'),
      });
  }

  // Accende il segnale dopo qualche secondo di attesa; restituisce il timer da cancellare a fine chiamata.
  private avvisoDopoAttesa(segnale: WritableSignal<boolean>) {
    return setTimeout(() => segnale.set(true), AVVISO_ATTESA_MS);
  }
}
