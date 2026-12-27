import { provideHttpClient } from '@angular/common/http';
import { HttpTestingController, provideHttpClientTesting } from '@angular/common/http/testing';
import { TestBed } from '@angular/core/testing';
import { AntiRobotService } from '../../services/anti-robot.service';
import { FakeAntiRobot } from '../../../testing/fake-anti-robot';
import { SignUpPage } from './sign-up';

describe('SignUpPage', () => {
  let http: HttpTestingController;
  let antiRobot: FakeAntiRobot;

  beforeEach(async () => {
    antiRobot = new FakeAntiRobot();
    await TestBed.configureTestingModule({
      imports: [SignUpPage],
      providers: [
        provideHttpClient(),
        provideHttpClientTesting(),
        { provide: AntiRobotService, useValue: antiRobot },
      ],
    }).compileComponents();
    http = TestBed.inject(HttpTestingController);
  });

  async function update(fixture: { whenStable(): Promise<unknown>; detectChanges(): void }) {
    await fixture.whenStable();
    fixture.detectChanges();
  }

  type Page = {
    newFullName: string;
    newEmail: string;
    addMember(): void;
    antiRobotToken(): string | null;
  };

  // Apre la pagina con la chiave anti-robot (da /api/info) e aspetta il token del riquadro.
  async function open(antiRobotKey = 'chiave-sito') {
    const fixture = TestBed.createComponent(SignUpPage);
    http
      .expectOne('/api/info')
      .flush({ environment: 'Staging', version: 'v1', antiRobotKey, reservedArea: true });
    await update(fixture);
    await update(fixture);
    return { fixture, page: fixture.componentInstance as unknown as Page };
  }

  async function fill(fullName: string, email: string) {
    const opened = await open();
    opened.page.newFullName = fullName;
    opened.page.newEmail = email;
    opened.page.addMember();
    return opened;
  }

  it('non mostra la lista dei soci e non la chiede al server', async () => {
    const { fixture } = await open();
    const el = fixture.nativeElement as HTMLElement;
    expect(el.querySelector('form')).not.toBeNull();
    expect(el.querySelector('ul')).toBeNull();
    http.expectNone('/api/members');
  });

  it('senza chiave anti-robot il modulo non e disponibile', async () => {
    const { fixture, page } = await open('');
    const el = fixture.nativeElement as HTMLElement;
    expect(el.querySelector('.error')?.textContent).toContain('non è disponibile');
    expect(page.antiRobotToken()).toBeNull();
  });

  it('invia nome, email e token, conferma l invio e rifà il riquadro', async () => {
    const { fixture, page } = await fill('Anna Verdi', 'anna@esempio.it');
    const req = http.expectOne({ method: 'POST', url: '/api/members' });
    expect(req.request.body).toEqual({
      fullName: 'Anna Verdi',
      email: 'anna@esempio.it',
      antiRobotToken: 'token-prova',
    });
    req.flush({
      member: { id: 2, fullName: 'Anna Verdi', email: 'anna@esempio.it' },
      emailSent: true,
    });
    await update(fixture);

    const el = fixture.nativeElement as HTMLElement;
    expect(el.querySelector('.result')?.textContent).toContain(
      'La richiesta iscrizione del socio Anna Verdi è stata ricevuta',
    );
    expect(page.newFullName).toBe('');
    expect(page.newEmail).toBe('');
    // Il token usato non vale piu': il riquadro e' ripartito e ne ha dato uno nuovo.
    expect(antiRobot.resetCount).toBe(1);
    expect(page.antiRobotToken()).toBe('token-prova-2');
  });

  it('se il salvataggio dura dice che il sistema si sta avviando, e poi che ci mette di piu', async () => {
    const { fixture } = await open();
    vi.useFakeTimers();
    const page = fixture.componentInstance as unknown as Page;
    page.newFullName = 'Anna Verdi';
    page.newEmail = 'anna@esempio.it';
    page.addMember();
    vi.advanceTimersByTime(10_000);
    fixture.detectChanges();

    const el = fixture.nativeElement as HTMLElement;
    expect(el.querySelector('.waiting')?.textContent).toContain('Il sistema si sta avviando');
    expect(el.querySelector('.waiting')?.textContent).toContain('circa un minuto');

    vi.advanceTimersByTime(50_000);
    fixture.detectChanges();
    expect(el.querySelector('.waiting')?.textContent).toContain('più del solito');

    http.expectOne({ method: 'POST', url: '/api/members' }).flush({
      member: { id: 2, fullName: 'Anna Verdi', email: 'anna@esempio.it' },
      emailSent: true,
    });
    vi.useRealTimers();
  });

  it('se l email non parte lo dice, spiega come riprovare e lascia i dati nei campi', async () => {
    const { fixture, page } = await fill('Anna Verdi', 'anna@esempio.it');
    http.expectOne({ method: 'POST', url: '/api/members' }).flush({
      member: { id: 2, fullName: 'Anna Verdi', email: 'anna@esempio.it' },
      emailSent: false,
    });
    await update(fixture);

    const el = fixture.nativeElement as HTMLElement;
    expect(el.querySelector('.error')?.textContent).toContain(
      "non siamo riusciti a inviare l'email di conferma",
    );
    expect(el.querySelector('.error')?.textContent).toContain('Riprova tra qualche minuto');
    expect(page.newFullName).toBe('Anna Verdi');
    expect(page.newEmail).toBe('anna@esempio.it');
  });

  it('troppe richieste: lo dice', async () => {
    const { fixture } = await fill('Anna Verdi', 'anna@esempio.it');
    http
      .expectOne({ method: 'POST', url: '/api/members' })
      .flush('troppe', { status: 429, statusText: 'Too Many Requests' });
    await update(fixture);

    const el = fixture.nativeElement as HTMLElement;
    expect(el.querySelector('.error')?.textContent).toContain('Troppe richieste');
  });

  it('troppe richieste per la stessa email: mostra la spiegazione del server', async () => {
    const { fixture } = await fill('Anna Verdi', 'anna@esempio.it');
    http
      .expectOne({ method: 'POST', url: '/api/members' })
      .flush(
        { detail: 'Troppe richieste per questo indirizzo email. Riprova domani.' },
        { status: 429, statusText: 'Too Many Requests' },
      );
    await update(fixture);

    const el = fixture.nativeElement as HTMLElement;
    expect(el.querySelector('.error')?.textContent).toContain('per questo indirizzo email');
  });

  it('verifica anti-robot non superata: lo dice', async () => {
    const { fixture } = await fill('Anna Verdi', 'anna@esempio.it');
    http
      .expectOne({ method: 'POST', url: '/api/members' })
      .flush(
        { errors: { AntiRobotToken: ['Verifica anti-robot non superata.'] } },
        { status: 400, statusText: 'Bad Request' },
      );
    await update(fixture);

    const el = fixture.nativeElement as HTMLElement;
    expect(el.querySelector('.error')?.textContent).toContain('non sono un robot');
  });

  it('se il salvataggio fallisce nome ed email restano nei campi', async () => {
    const { fixture, page } = await fill('Anna Verdi', 'anna@esempio.it');
    http
      .expectOne({ method: 'POST', url: '/api/members' })
      .flush('error', { status: 500, statusText: 'Errore' });
    await update(fixture);

    expect((fixture.nativeElement as HTMLElement).querySelector('.error')?.textContent).toContain(
      'Impossibile salvare il socio',
    );
    expect(page.newFullName).toBe('Anna Verdi');
    expect(page.newEmail).toBe('anna@esempio.it');
  });

  it('nome con link o simboli: lo dice subito senza chiamare il server', async () => {
    const { fixture, page } = await fill('Vinci su www.truffa.it', 'anna@esempio.it');
    await update(fixture);

    const el = fixture.nativeElement as HTMLElement;
    expect(el.querySelector('.error')?.textContent).toContain('solo lettere');
    http.expectNone('/api/members');
    // Il token non e' stato usato: si puo' correggere il nome e inviare subito.
    expect(page.antiRobotToken()).toBe('token-prova');
  });

  it('accetta nomi con accenti, apostrofi e trattini', async () => {
    await fill('Nicolò D’Angelo-Rossi', 'nicolo@esempio.it');
    http.expectOne({ method: 'POST', url: '/api/members' });
  });

  it('nome rifiutato dal server: spiega cosa e ammesso', async () => {
    const { fixture } = await fill('Anna Verdi', 'anna@esempio.it');
    http.expectOne({ method: 'POST', url: '/api/members' }).flush(
      {
        errors: {
          FullName: ['Il nome può contenere solo lettere, spazi, apostrofi e trattini.'],
        },
      },
      { status: 400, statusText: 'Bad Request' },
    );
    await update(fixture);

    const el = fixture.nativeElement as HTMLElement;
    expect(el.querySelector('.error')?.textContent).toContain('solo lettere');
  });
});
