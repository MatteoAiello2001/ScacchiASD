import { Component, inject, signal } from '@angular/core';
import { FormsModule } from '@angular/forms';
import { finalize, timeout } from 'rxjs';
import { ATTESA_LUNGA_MS, TEMPO_MASSIMO_MS } from '../../services/attesa';
import { SocioService } from '../../services/socio.service';

// Pagina pubblica: e' la prima cosa che vede chi apre il sito.
@Component({
  selector: 'app-iscrizione',
  imports: [FormsModule],
  templateUrl: './iscrizione.html',
  styleUrl: './iscrizione.css',
})
export class IscrizionePage {
  private readonly socioService = inject(SocioService);

  protected readonly nomeMaxLength = 200;
  protected readonly emailMaxLength = 254;

  protected readonly invioInCorso = signal(false);
  protected readonly attesaLunga = signal(false);
  protected readonly erroreInvio = signal<string | null>(null);
  // Esito dopo il salvataggio: se l'email e' partita oppure no.
  protected readonly esito = signal<{ testo: string; ok: boolean } | null>(null);

  protected nuovoNome = '';
  protected nuovaEmail = '';

  protected aggiungiSocio(): void {
    const nome = this.nuovoNome.trim();
    const email = this.nuovaEmail.trim();
    if (!nome || !email || this.invioInCorso()) return;

    this.invioInCorso.set(true);
    this.erroreInvio.set(null);
    this.esito.set(null);
    this.attesaLunga.set(false);
    const lunga = setTimeout(() => this.attesaLunga.set(true), ATTESA_LUNGA_MS);

    this.socioService
      .creaSocio(nome, email)
      .pipe(
        timeout(TEMPO_MASSIMO_MS),
        finalize(() => {
          clearTimeout(lunga);
          this.invioInCorso.set(false);
        }),
      )
      .subscribe({
        next: ({ emailInviata }) => {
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
