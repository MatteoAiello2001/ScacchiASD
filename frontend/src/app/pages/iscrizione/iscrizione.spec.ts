import { provideHttpClient } from '@angular/common/http';
import { HttpTestingController, provideHttpClientTesting } from '@angular/common/http/testing';
import { TestBed } from '@angular/core/testing';
import { AntiRobotService } from '../../services/anti-robot.service';
import { AntiRobotFinto } from '../../../testing/anti-robot-finto';
import { IscrizionePage } from './iscrizione';

describe('IscrizionePage', () => {
  let http: HttpTestingController;
  let antiRobot: AntiRobotFinto;

  beforeEach(async () => {
    antiRobot = new AntiRobotFinto();
    await TestBed.configureTestingModule({
      imports: [IscrizionePage],
      providers: [
        provideHttpClient(),
        provideHttpClientTesting(),
        { provide: AntiRobotService, useValue: antiRobot },
      ],
    }).compileComponents();
    http = TestBed.inject(HttpTestingController);
  });

  async function aggiorna(fixture: { whenStable(): Promise<unknown>; detectChanges(): void }) {
    await fixture.whenStable();
    fixture.detectChanges();
  }

  type Pagina = {
    nuovoNome: string;
    nuovaEmail: string;
    aggiungiSocio(): void;
    tokenAntiRobot(): string | null;
  };

  // Apre la pagina con la chiave anti-robot (da /api/info) e aspetta il token del riquadro.
  async function apri(chiaveAntiRobot = 'chiave-sito') {
    const fixture = TestBed.createComponent(IscrizionePage);
    http
      .expectOne('/api/info')
      .flush({ ambiente: 'Staging', versione: 'v1', chiaveAntiRobot, areaRiservata: true });
    await aggiorna(fixture);
    await aggiorna(fixture);
    return { fixture, pagina: fixture.componentInstance as unknown as Pagina };
  }

  async function compila(nome: string, email: string) {
    const aperta = await apri();
    aperta.pagina.nuovoNome = nome;
    aperta.pagina.nuovaEmail = email;
    aperta.pagina.aggiungiSocio();
    return aperta;
  }

  it('non mostra la lista dei soci e non la chiede al server', async () => {
    const { fixture } = await apri();
    const el = fixture.nativeElement as HTMLElement;
    expect(el.querySelector('form')).not.toBeNull();
    expect(el.querySelector('ul')).toBeNull();
    http.expectNone('/api/soci');
  });

  it('senza chiave anti-robot il modulo non e disponibile', async () => {
    const { fixture, pagina } = await apri('');
    const el = fixture.nativeElement as HTMLElement;
    expect(el.querySelector('.errore')?.textContent).toContain('non è disponibile');
    expect(pagina.tokenAntiRobot()).toBeNull();
  });

  it('invia nome, email e token, conferma l invio e rifà il riquadro', async () => {
    const { fixture, pagina } = await compila('Anna Verdi', 'anna@esempio.it');
    const richiesta = http.expectOne({ method: 'POST', url: '/api/soci' });
    expect(richiesta.request.body).toEqual({
      nome: 'Anna Verdi',
      email: 'anna@esempio.it',
      tokenAntiRobot: 'token-prova',
    });
    richiesta.flush({
      socio: { id: 2, nome: 'Anna Verdi', email: 'anna@esempio.it' },
      emailInviata: true,
    });
    await aggiorna(fixture);

    const el = fixture.nativeElement as HTMLElement;
    expect(el.querySelector('.esito')?.textContent).toContain(
      'La richiesta iscrizione del socio Anna Verdi è stata ricevuta',
    );
    expect(pagina.nuovoNome).toBe('');
    expect(pagina.nuovaEmail).toBe('');
    // Il token usato non vale piu': il riquadro e' ripartito e ne ha dato uno nuovo.
    expect(antiRobot.ricominciato).toBe(1);
    expect(pagina.tokenAntiRobot()).toBe('token-prova-2');
  });

  it('se il salvataggio dura dice che il sistema si sta avviando, e poi che ci mette di piu', async () => {
    const { fixture } = await apri();
    vi.useFakeTimers();
    const pagina = fixture.componentInstance as unknown as Pagina;
    pagina.nuovoNome = 'Anna Verdi';
    pagina.nuovaEmail = 'anna@esempio.it';
    pagina.aggiungiSocio();
    vi.advanceTimersByTime(10_000);
    fixture.detectChanges();

    const el = fixture.nativeElement as HTMLElement;
    expect(el.querySelector('.attesa')?.textContent).toContain('Il sistema si sta avviando');
    expect(el.querySelector('.attesa')?.textContent).toContain('circa un minuto');

    vi.advanceTimersByTime(50_000);
    fixture.detectChanges();
    expect(el.querySelector('.attesa')?.textContent).toContain('più del solito');

    http.expectOne({ method: 'POST', url: '/api/soci' }).flush({
      socio: { id: 2, nome: 'Anna Verdi', email: 'anna@esempio.it' },
      emailInviata: true,
    });
    vi.useRealTimers();
  });

  it('se l email non parte lo dice, spiega come riprovare e lascia i dati nei campi', async () => {
    const { fixture, pagina } = await compila('Anna Verdi', 'anna@esempio.it');
    http.expectOne({ method: 'POST', url: '/api/soci' }).flush({
      socio: { id: 2, nome: 'Anna Verdi', email: 'anna@esempio.it' },
      emailInviata: false,
    });
    await aggiorna(fixture);

    const el = fixture.nativeElement as HTMLElement;
    expect(el.querySelector('.errore')?.textContent).toContain(
      "non siamo riusciti a inviare l'email di conferma",
    );
    expect(el.querySelector('.errore')?.textContent).toContain('Riprova tra qualche minuto');
    expect(pagina.nuovoNome).toBe('Anna Verdi');
    expect(pagina.nuovaEmail).toBe('anna@esempio.it');
  });

  it('troppe richieste: lo dice', async () => {
    const { fixture } = await compila('Anna Verdi', 'anna@esempio.it');
    http
      .expectOne({ method: 'POST', url: '/api/soci' })
      .flush('troppe', { status: 429, statusText: 'Too Many Requests' });
    await aggiorna(fixture);

    const el = fixture.nativeElement as HTMLElement;
    expect(el.querySelector('.errore')?.textContent).toContain('Troppe richieste');
  });

  it('troppe richieste per la stessa email: mostra la spiegazione del server', async () => {
    const { fixture } = await compila('Anna Verdi', 'anna@esempio.it');
    http
      .expectOne({ method: 'POST', url: '/api/soci' })
      .flush(
        { detail: 'Troppe richieste per questo indirizzo email. Riprova domani.' },
        { status: 429, statusText: 'Too Many Requests' },
      );
    await aggiorna(fixture);

    const el = fixture.nativeElement as HTMLElement;
    expect(el.querySelector('.errore')?.textContent).toContain('per questo indirizzo email');
  });

  it('verifica anti-robot non superata: lo dice', async () => {
    const { fixture } = await compila('Anna Verdi', 'anna@esempio.it');
    http
      .expectOne({ method: 'POST', url: '/api/soci' })
      .flush(
        { errors: { TokenAntiRobot: ['Verifica anti-robot non superata.'] } },
        { status: 400, statusText: 'Bad Request' },
      );
    await aggiorna(fixture);

    const el = fixture.nativeElement as HTMLElement;
    expect(el.querySelector('.errore')?.textContent).toContain('non sono un robot');
  });

  it('se il salvataggio fallisce nome ed email restano nei campi', async () => {
    const { fixture, pagina } = await compila('Anna Verdi', 'anna@esempio.it');
    http
      .expectOne({ method: 'POST', url: '/api/soci' })
      .flush('errore', { status: 500, statusText: 'Errore' });
    await aggiorna(fixture);

    expect((fixture.nativeElement as HTMLElement).querySelector('.errore')?.textContent).toContain(
      'Impossibile salvare il socio',
    );
    expect(pagina.nuovoNome).toBe('Anna Verdi');
    expect(pagina.nuovaEmail).toBe('anna@esempio.it');
  });

  it('nome con link o simboli: lo dice subito senza chiamare il server', async () => {
    const { fixture, pagina } = await compila('Vinci su www.truffa.it', 'anna@esempio.it');
    await aggiorna(fixture);

    const el = fixture.nativeElement as HTMLElement;
    expect(el.querySelector('.errore')?.textContent).toContain('solo lettere');
    http.expectNone('/api/soci');
    // Il token non e' stato usato: si puo' correggere il nome e inviare subito.
    expect(pagina.tokenAntiRobot()).toBe('token-prova');
  });

  it('accetta nomi con accenti, apostrofi e trattini', async () => {
    await compila('Nicolò D’Angelo-Rossi', 'nicolo@esempio.it');
    http.expectOne({ method: 'POST', url: '/api/soci' });
  });

  it('nome rifiutato dal server: spiega cosa e ammesso', async () => {
    const { fixture } = await compila('Anna Verdi', 'anna@esempio.it');
    http
      .expectOne({ method: 'POST', url: '/api/soci' })
      .flush(
        { errors: { Nome: ['Il nome può contenere solo lettere, spazi, apostrofi e trattini.'] } },
        { status: 400, statusText: 'Bad Request' },
      );
    await aggiorna(fixture);

    const el = fixture.nativeElement as HTMLElement;
    expect(el.querySelector('.errore')?.textContent).toContain('solo lettere');
  });
});
