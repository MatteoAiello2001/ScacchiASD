import { provideHttpClient } from '@angular/common/http';
import { HttpTestingController, provideHttpClientTesting } from '@angular/common/http/testing';
import { TestBed } from '@angular/core/testing';
import { ActivatedRoute, convertToParamMap, provideRouter } from '@angular/router';
import { AntiRobotService } from '../../services/anti-robot.service';
import { FakeAntiRobot } from '../../../testing/fake-anti-robot';
import { ConfirmEmailPage } from './confirm-email';

// Un codice con la forma giusta (43 caratteri, come quelli generati dal server).
const CODE = 'AbCdEfGhIjKlMnOpQrStUvWxYz0123456789-_abcde';

describe('ConfirmEmailPage', () => {
  let http: HttpTestingController;
  let antiRobot: FakeAntiRobot;

  // Apre la pagina come se arrivasse dal link dell'email (/conferma?codice=...).
  async function open(code: string | null) {
    antiRobot = new FakeAntiRobot();
    await TestBed.configureTestingModule({
      imports: [ConfirmEmailPage],
      providers: [
        provideHttpClient(),
        provideHttpClientTesting(),
        provideRouter([]),
        { provide: AntiRobotService, useValue: antiRobot },
        {
          provide: ActivatedRoute,
          useValue: {
            snapshot: { queryParamMap: convertToParamMap(code ? { codice: code } : {}) },
          },
        },
      ],
    }).compileComponents();
    http = TestBed.inject(HttpTestingController);
    const fixture = TestBed.createComponent(ConfirmEmailPage);
    fixture.detectChanges();
    return fixture;
  }

  // Apre la pagina con un codice valido e aspetta il riquadro "non sono un robot".
  async function openReady() {
    const fixture = await open(CODE);
    http.expectOne('/api/info').flush({
      environment: 'Staging',
      version: 'v1',
      antiRobotKey: 'chiave',
      reservedArea: true,
    });
    await update(fixture);
    await update(fixture);
    return fixture;
  }

  async function update(fixture: { whenStable(): Promise<unknown>; detectChanges(): void }) {
    await fixture.whenStable();
    fixture.detectChanges();
  }

  function button(fixture: { nativeElement: unknown }) {
    return (fixture.nativeElement as HTMLElement).querySelector('.confirm') as HTMLButtonElement;
  }

  it('all apertura non conferma: aspetta il clic sul pulsante', async () => {
    const fixture = await openReady();
    const el = fixture.nativeElement as HTMLElement;
    expect(el.textContent).toContain('Clicca il pulsante per confermare');
    expect(button(fixture).textContent).toContain('Conferma la mia email');
    http.expectNone('/api/members/confirm');
  });

  it('senza il "non sono un robot" il pulsante resta spento', async () => {
    const fixture = await open(CODE);
    http
      .expectOne('/api/info')
      .flush({ environment: 'Staging', version: 'v1', antiRobotKey: '', reservedArea: true });
    await update(fixture);

    expect(button(fixture).disabled).toBe(true);
    expect((fixture.nativeElement as HTMLElement).textContent).toContain('non è disponibile');
  });

  it('al clic invia codice e token e ringrazia', async () => {
    const fixture = await openReady();
    button(fixture).click();

    const req = http.expectOne({ method: 'POST', url: '/api/members/confirm' });
    expect(req.request.body).toEqual({ code: CODE, antiRobotToken: 'token-prova' });
    req.flush({ fullName: 'Anna Verdi', alreadyConfirmed: false });
    await update(fixture);

    const el = fixture.nativeElement as HTMLElement;
    expect(el.querySelector('.result')?.textContent).toContain(
      'Grazie Anna Verdi, la tua email è confermata',
    );
    expect(el.querySelector('a.back')?.getAttribute('href')).toBe('/');
  });

  it('se era gia confermata lo dice senza errore', async () => {
    const fixture = await openReady();
    button(fixture).click();
    http
      .expectOne({ method: 'POST', url: '/api/members/confirm' })
      .flush({ fullName: 'Anna Verdi', alreadyConfirmed: true });
    await update(fixture);

    const el = fixture.nativeElement as HTMLElement;
    expect(el.querySelector('.result')?.textContent).toContain('era già confermata');
  });

  it('link senza codice: niente riquadro, niente server, link non valido', async () => {
    const fixture = await open(null);
    await update(fixture);

    const el = fixture.nativeElement as HTMLElement;
    expect(el.querySelector('.error')?.textContent).toContain('non valido');
    expect(el.querySelector('app-anti-robot')).toBeNull();
    http.expectNone('/api/members/confirm');
  });

  it('codice rovinato (forma sbagliata): link non valido senza chiedere al server', async () => {
    const fixture = await open('codice-troncato');
    await update(fixture);

    const el = fixture.nativeElement as HTMLElement;
    expect(el.querySelector('.error')?.textContent).toContain('non valido');
    http.expectNone('/api/members/confirm');
  });

  it('codice sconosciuto: link non valido', async () => {
    const fixture = await openReady();
    button(fixture).click();
    http
      .expectOne({ method: 'POST', url: '/api/members/confirm' })
      .flush(null, { status: 404, statusText: 'Not Found' });
    await update(fixture);

    const el = fixture.nativeElement as HTMLElement;
    expect(el.querySelector('.error')?.textContent).toContain('non valido');
  });

  it('verifica anti-robot non superata: lo dice e si puo riprovare', async () => {
    const fixture = await openReady();
    button(fixture).click();
    http
      .expectOne({ method: 'POST', url: '/api/members/confirm' })
      .flush(
        { errors: { AntiRobotToken: ['Verifica anti-robot non superata.'] } },
        { status: 400, statusText: 'Bad Request' },
      );
    await update(fixture);

    const el = fixture.nativeElement as HTMLElement;
    expect(el.querySelector('.error')?.textContent).toContain('non sono un robot');
    expect(antiRobot.resetCount).toBe(1);
    expect(button(fixture).disabled).toBe(false);
  });

  it('se il server non risponde lo dice e il pulsante riprova con un token nuovo', async () => {
    const fixture = await openReady();
    button(fixture).click();
    http
      .expectOne({ method: 'POST', url: '/api/members/confirm' })
      .flush('error', { status: 500, statusText: 'Errore' });
    await update(fixture);

    const el = fixture.nativeElement as HTMLElement;
    expect(el.querySelector('.error')?.textContent).toContain('Impossibile confermare');

    button(fixture).click();
    const req = http.expectOne({ method: 'POST', url: '/api/members/confirm' });
    expect(req.request.body.antiRobotToken).toBe('token-prova-2');
    req.flush({ fullName: 'Anna Verdi', alreadyConfirmed: false });
    await update(fixture);
    expect(el.querySelector('.result')?.textContent).toContain('la tua email è confermata');
  });

  it('se la conferma dura avvisa che sta ancora lavorando', async () => {
    const fixture = await openReady();
    vi.useFakeTimers();
    button(fixture).click();
    vi.advanceTimersByTime(10_000);
    fixture.detectChanges();

    const el = fixture.nativeElement as HTMLElement;
    expect(el.querySelector('.waiting')?.textContent).toContain('Il sistema si sta avviando');
    expect(button(fixture).disabled).toBe(true);
    http
      .expectOne({ method: 'POST', url: '/api/members/confirm' })
      .flush({ fullName: 'Anna Verdi', alreadyConfirmed: false });
    vi.useRealTimers();
  });

  it('troppe richieste da questa connessione: lo dice', async () => {
    const fixture = await openReady();
    button(fixture).click();
    http
      .expectOne({ method: 'POST', url: '/api/members/confirm' })
      .flush('troppe', { status: 429, statusText: 'Too Many Requests' });
    await update(fixture);

    const el = fixture.nativeElement as HTMLElement;
    expect(el.querySelector('.error')?.textContent).toContain('Troppe richieste');
  });

  it('doppio clic sul pulsante: una sola richiesta', async () => {
    const fixture = await openReady();
    const page = fixture.componentInstance as unknown as { confirm(): void };
    page.confirm();
    page.confirm();

    http.expectOne({ method: 'POST', url: '/api/members/confirm' });
    fixture.detectChanges();
    expect(button(fixture).disabled).toBe(true);
  });
});
