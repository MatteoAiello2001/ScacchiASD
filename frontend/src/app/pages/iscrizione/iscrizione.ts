import { Component, inject, signal, viewChild } from '@angular/core';
import { FormsModule } from '@angular/forms';
import { finalize, timeout } from 'rxjs';
import { AntiRobotComponent } from '../../components/anti-robot/anti-robot';
import { AttesaComponent } from '../../components/attesa/attesa';
import { Attesa, TEMPO_MASSIMO_MS } from '../../services/attesa';
import { ErroreServer, messaggioErroreComune } from '../../services/messaggi-errore';
import { SocioService } from '../../services/socio.service';

// Stessa regola del server (NomeSocio.cs): il nome finisce nell'email, quindi solo lettere
// (anche accentate), spazi, apostrofi e trattini. Qui serve solo a dirlo subito, decide il server.
const FORMA_NOME = /^\p{L}[\p{L}\p{M} '’-]*$/u;
const ERRORE_NOME = 'Il nome può contenere solo lettere, spazi, apostrofi e trattini.';

// Pagina pubblica: e' la prima cosa che vede chi apre il sito.
// Protezioni contro chi vuole usarla per mandare email a raffica: riquadro "non sono un robot"
// (Cloudflare Turnstile) e limite di richieste per indirizzo sul server.
@Component({
  selector: 'app-iscrizione',
  imports: [FormsModule, AntiRobotComponent, AttesaComponent],
  templateUrl: './iscrizione.html',
  styleUrl: './iscrizione.css',
})
export class IscrizionePage {
  private readonly socioService = inject(SocioService);

  protected readonly nomeMaxLength = 200;
  protected readonly emailMaxLength = 254;

  private readonly antiRobot = viewChild.required(AntiRobotComponent);
  protected readonly tokenAntiRobot = signal<string | null>(null);

  protected readonly invioInCorso = signal(false);
  protected readonly attesa = new Attesa();
  protected readonly erroreInvio = signal<string | null>(null);
  // Esito dopo il salvataggio: se l'email e' partita oppure no.
  protected readonly esito = signal<{ testo: string; ok: boolean } | null>(null);

  protected nuovoNome = '';
  protected nuovaEmail = '';

  protected aggiungiSocio(): void {
    const nome = this.nuovoNome.trim();
    const email = this.nuovaEmail.trim();
    const token = this.tokenAntiRobot();
    if (!nome || !email || !token || this.invioInCorso()) return;

    this.esito.set(null);
    if (!FORMA_NOME.test(nome)) {
      // Il token non e' stato usato: resta valido per il prossimo tentativo.
      this.erroreInvio.set(ERRORE_NOME);
      return;
    }

    this.invioInCorso.set(true);
    this.erroreInvio.set(null);
    this.attesa.inizia();

    this.socioService
      .creaSocio(nome, email, token)
      .pipe(
        timeout(TEMPO_MASSIMO_MS),
        finalize(() => {
          this.attesa.ferma();
          this.invioInCorso.set(false);
          // Il token vale una volta sola: dopo ogni invio il riquadro riparte.
          this.antiRobot().ricomincia();
        }),
      )
      .subscribe({
        next: ({ emailInviata }) => {
          if (emailInviata) {
            this.esito.set({
              testo:
                `La richiesta iscrizione del socio ${nome} è stata ricevuta. ` +
                `Devi aver ricevuto una email all'indirizzo ${email} ` +
                `dove devi confermare la richiesta di iscrizione.`,
              ok: true,
            });
            this.nuovoNome = '';
            this.nuovaEmail = '';
            return;
          }
          // Nome ed email restano nei campi: per riprovare basta cliccare di nuovo Aggiungi.
          this.esito.set({
            testo:
              `La richiesta iscrizione del socio ${nome} è stata ricevuta, ` +
              `ma non siamo riusciti a inviare l'email di conferma. ` +
              `Riprova tra qualche minuto cliccando di nuovo Aggiungi ` +
              `(al massimo 3 volte al giorno con la stessa email).`,
            ok: false,
          });
        },
        // Nome ed email restano nei campi: basta cliccare di nuovo Aggiungi.
        error: (err) => this.erroreInvio.set(messaggioErrore(err)),
      });
  }
}

function messaggioErrore(err: ErroreServer): string {
  const comune = messaggioErroreComune(err);
  if (comune) return comune;
  if (err?.status === 400 && err.error?.errors?.['Nome']) return ERRORE_NOME;
  if (err?.status === 400) {
    return 'Controlla i dati: il nome è obbligatorio e l’email deve essere valida.';
  }
  return 'Impossibile salvare il socio. Riprova.';
}
