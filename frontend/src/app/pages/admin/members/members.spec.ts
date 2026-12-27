import { provideHttpClient } from '@angular/common/http';
import { HttpTestingController, provideHttpClientTesting } from '@angular/common/http/testing';
import { TestBed } from '@angular/core/testing';
import { provideRouter } from '@angular/router';
import { AntiRobotService } from '../../../services/anti-robot.service';
import { FakeAntiRobot } from '../../../../testing/fake-anti-robot';
import { MembersPage } from './members';

describe('MembersPage', () => {
  let http: HttpTestingController;
  let antiRobot: FakeAntiRobot;

  beforeEach(async () => {
    antiRobot = new FakeAntiRobot();
    await TestBed.configureTestingModule({
      imports: [MembersPage],
      providers: [
        provideHttpClient(),
        provideHttpClientTesting(),
        provideRouter([]),
        { provide: AntiRobotService, useValue: antiRobot },
      ],
    }).compileComponents();
    http = TestBed.inject(HttpTestingController);
  });

  async function update(fixture: { whenStable(): Promise<unknown>; detectChanges(): void }) {
    await fixture.whenStable();
    fixture.detectChanges();
  }

  // Apre la pagina: /api/info dice se l'area riservata e' attiva e da' la chiave del riquadro
  // "non sono un robot"; il riquadro finto da' subito il token e parte la richiesta della lista.
  async function open(reservedArea = true, antiRobotKey = 'chiave') {
    const fixture = TestBed.createComponent(MembersPage);
    http
      .expectOne('/api/info')
      .flush({ environment: 'Staging', version: 'v1', antiRobotKey, reservedArea });
    await update(fixture);
    await update(fixture);
    return fixture;
  }

  it('chiede la lista con il token "non sono un robot" e mostra i soci', async () => {
    const fixture = await open();
    const req = http.expectOne('/api/members');
    expect(req.request.headers.get('X-AntiRobot')).toBe('token-prova');
    req.flush([{ id: 1, fullName: 'Mario Rossi', email: 'mario@esempio.it' }]);
    await update(fixture);

    const el = fixture.nativeElement as HTMLElement;
    expect(el.querySelector('tbody .name')?.textContent).toContain('Mario Rossi');
    expect(el.querySelector('tbody .email')?.textContent).toContain('mario@esempio.it');
    expect(el.querySelector('.count')?.textContent).toContain('1');
    expect(el.querySelector('app-anti-robot')).toBeNull();
  });

  it('senza "non sono un robot" non chiede la lista e dice che non e disponibile', async () => {
    const fixture = await open(true, '');

    const el = fixture.nativeElement as HTMLElement;
    expect(el.textContent).toContain('Per vedere la lista conferma di non essere un robot');
    expect(el.textContent).toContain('non è disponibile');
    http.expectNone('/api/members');
  });

  it('un socio senza email mostra un trattino', async () => {
    const fixture = await open();
    http.expectOne('/api/members').flush([{ id: 1, fullName: 'Vecchio Socio', email: null }]);
    await update(fixture);

    const el = fixture.nativeElement as HTMLElement;
    expect(el.querySelector('tbody .name')?.textContent).toContain('Vecchio Socio');
    expect(el.querySelector('tbody .email')?.textContent?.trim()).toBe('—');
  });

  it('mostra se l email e confermata e quando', async () => {
    const fixture = await open();
    http.expectOne('/api/members').flush([
      {
        id: 1,
        fullName: 'Anna Verdi',
        email: 'anna@esempio.it',
        sysCreation: '2026-12-06T20:00:00+00:00',
        isEmailConfirmed: true,
        emailConfirmationDate: '2026-12-06T20:05:00+00:00',
        confirmationExpected: true,
      },
      {
        id: 2,
        fullName: 'Mario Rossi',
        email: 'mario@esempio.it',
        sysCreation: '2026-12-06T21:00:00+00:00',
        isEmailConfirmed: false,
        emailConfirmationDate: null,
        confirmationExpected: true,
      },
      {
        id: 3,
        fullName: 'Vecchio Socio',
        email: null,
        sysCreation: '2026-12-13T22:00:00+00:00',
        isEmailConfirmed: false,
        emailConfirmationDate: null,
        confirmationExpected: false,
      },
    ]);
    await update(fixture);

    const rows = (fixture.nativeElement as HTMLElement).querySelectorAll('tbody tr');
    expect(rows[0].querySelector('.status')?.textContent).toContain('Sì');
    expect(rows[0].textContent).toContain('06/12/2026');
    expect(rows[1].querySelector('.status')?.textContent).toContain('Da confermare');
    expect(rows[1].querySelectorAll('.date')[1].textContent?.trim()).toBe('—');
    // Inserito prima della conferma email: ne' "Si'" ne' "Da confermare".
    expect(rows[2].querySelector('.status')).toBeNull();
    expect(rows[2].querySelector('.none')?.textContent?.trim()).toBe('—');
    // La data di creazione c'e' sempre, anche per i soci vecchi.
    expect(rows[2].querySelectorAll('.date')[0].textContent).toContain('13/12/2026');
  });

  it('mentre carica mostra il caricamento e non il conteggio', async () => {
    const fixture = await open();

    const el = fixture.nativeElement as HTMLElement;
    expect(el.querySelector('.loading')?.textContent).toContain('Carico i soci');
    expect(el.querySelector('.count')).toBeNull();
    http.expectOne('/api/members').flush([]);
  });

  it('se il caricamento fallisce lo dice e Riprova ricarica con un token nuovo', async () => {
    const fixture = await open();
    http.expectOne('/api/members').flush('error', { status: 500, statusText: 'Errore' });
    await update(fixture);

    const el = fixture.nativeElement as HTMLElement;
    expect(el.querySelector('.error')?.textContent).toContain(
      'Errore nel caricamento della lista dei soci',
    );
    expect(antiRobot.resetCount).toBe(1);
    // Il token nuovo non fa ripartire la lista da sola: si riprova con il pulsante.
    http.expectNone('/api/members');

    (el.querySelector('.retry') as HTMLButtonElement).click();
    const req = http.expectOne('/api/members');
    expect(req.request.headers.get('X-AntiRobot')).toBe('token-prova-2');
    req.flush([{ id: 1, fullName: 'Mario Rossi', email: null }]);
    await update(fixture);
    expect(el.querySelector('tbody .name')?.textContent).toContain('Mario Rossi');
  });

  it('se il caricamento dura avvisa che sta ancora lavorando', async () => {
    const fixture = await open();
    http.expectOne('/api/members').flush('error', { status: 500, statusText: 'Errore' });
    await update(fixture);

    vi.useFakeTimers();
    (fixture.nativeElement as HTMLElement).querySelector<HTMLButtonElement>('.retry')!.click();
    vi.advanceTimersByTime(10_000);
    fixture.detectChanges();

    const el = fixture.nativeElement as HTMLElement;
    expect(el.querySelector('.loading')?.textContent).toContain('Il sistema si sta avviando');
    http.expectOne('/api/members').flush([]);
    vi.useRealTimers();
  });

  it('verifica anti-robot non superata: lo dice', async () => {
    const fixture = await open();
    http
      .expectOne('/api/members')
      .flush(
        { errors: { AntiRobotToken: ['Verifica anti-robot non superata.'] } },
        { status: 400, statusText: 'Bad Request' },
      );
    await update(fixture);

    const el = fixture.nativeElement as HTMLElement;
    expect(el.querySelector('.error')?.textContent).toContain('non sono un robot');
    expect(el.querySelector('.retry')).not.toBeNull();
  });

  it('mostra la scritta Area riservata', async () => {
    const fixture = await open();
    http.expectOne('/api/members').flush([]);
    await update(fixture);

    const el = fixture.nativeElement as HTMLElement;
    expect(el.querySelector('.reserved-area')?.textContent).toContain('Area riservata');
    expect(el.querySelector('form')).toBeNull();
    expect(el.querySelector('a.back')?.getAttribute('href')).toBe('/');
  });

  it('dove l area riservata e spenta non chiede la lista e lo dice', async () => {
    const fixture = await open(false);

    const el = fixture.nativeElement as HTMLElement;
    expect(el.textContent).toContain('non è ancora disponibile');
    expect(el.querySelector('app-anti-robot')).toBeNull();
    http.expectNone('/api/members');
  });

  it('troppe richieste da questa connessione: lo dice', async () => {
    const fixture = await open();
    http
      .expectOne('/api/members')
      .flush('troppe', { status: 429, statusText: 'Too Many Requests' });
    await update(fixture);

    const el = fixture.nativeElement as HTMLElement;
    expect(el.querySelector('.error')?.textContent).toContain('Troppe richieste');
  });
});
