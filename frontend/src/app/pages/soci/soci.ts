import { Component, inject, signal } from '@angular/core';
import { FormsModule } from '@angular/forms';
import { finalize, timeout } from 'rxjs';
import { Socio, SocioService } from '../../services/socio.service';

// Rete di sicurezza: di norma il database e' gia' sveglio (lo sveglia la schermata
// "Caricamento app"), ma se non risponde le chiamate aspettano fino a 1 minuto prima dell'errore.
const TEMPO_MASSIMO_MS = 60_000;

@Component({
  selector: 'app-soci',
  imports: [FormsModule],
  templateUrl: './soci.html',
  styleUrl: './soci.css',
})
export class SociPage {
  private readonly socioService = inject(SocioService);

  protected readonly nomeMaxLength = 200;
  protected readonly emailMaxLength = 254;
  protected readonly soci = signal<Socio[]>([]);

  protected readonly caricamento = signal(true);
  protected readonly erroreLista = signal<string | null>(null);

  protected readonly invioInCorso = signal(false);
  protected readonly erroreInvio = signal<string | null>(null);
  // Esito dopo il salvataggio: se l'email e' partita oppure no.
  protected readonly esito = signal<{ testo: string; ok: boolean } | null>(null);

  protected nuovoNome = '';
  protected nuovaEmail = '';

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

  protected aggiungiSocio(): void {
    const nome = this.nuovoNome.trim();
    const email = this.nuovaEmail.trim();
    if (!nome || !email || this.invioInCorso()) return;

    this.invioInCorso.set(true);
    this.erroreInvio.set(null);
    this.esito.set(null);

    this.socioService
      .creaSocio(nome, email)
      .pipe(
        timeout(TEMPO_MASSIMO_MS),
        finalize(() => this.invioInCorso.set(false)),
      )
      .subscribe({
        next: ({ socio, emailInviata }) => {
          // Il socio salvato entra subito nella lista, in ordine alfabetico come la restituisce il backend.
          this.soci.update((lista) =>
            [...lista, socio].sort((a, b) => a.nome.localeCompare(b.nome, 'it')),
          );
          this.esito.set(
            emailInviata
              ? { testo: `Socio salvato, email inviata a ${email}.`, ok: true }
              : { testo: "Socio salvato, ma l'email non è stata inviata.", ok: false },
          );
          this.nuovoNome = '';
          this.nuovaEmail = '';
        },
        // Nome ed email restano nei campi: basta cliccare di nuovo Aggiungi.
        error: (err) =>
          this.erroreInvio.set(
            err?.status === 400
              ? 'Controlla i dati: il nome è obbligatorio e l’email deve essere valida.'
              : 'Impossibile salvare il socio. Riprova.',
          ),
      });
  }
}
