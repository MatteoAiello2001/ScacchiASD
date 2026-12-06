import { provideHttpClient } from '@angular/common/http';
import { HttpTestingController, provideHttpClientTesting } from '@angular/common/http/testing';
import { TestBed } from '@angular/core/testing';
import { ActivatedRoute, convertToParamMap, provideRouter } from '@angular/router';
import { AntiRobotService } from '../../services/anti-robot.service';
import { AntiRobotFinto } from '../../../testing/anti-robot-finto';
import { ConfermaPage } from './conferma';

// Un codice con la forma giusta (43 caratteri, come quelli generati dal server).
const CODICE = 'AbCdEfGhIjKlMnOpQrStUvWxYz0123456789-_abcde';

describe('ConfermaPage', () => {
  let http: HttpTestingController;
  let antiRobot: AntiRobotFinto;

  // Apre la pagina come se arrivasse dal link dell'email (/conferma?codice=...).
  async function apri(codice: string | null) {
    antiRobot = new AntiRobotFinto();
    await TestBed.configureTestingModule({
      imports: [ConfermaPage],
      providers: [
        provideHttpClient(),
        provideHttpClientTesting(),
        provideRouter([]),
        { provide: AntiRobotService, useValue: antiRobot },
        {
          provide: ActivatedRoute,
          useValue: {
            snapshot: { queryParamMap: convertToParamMap(codice ? { codice } : {}) },
          },
        },
      ],
    }).compileComponents();
    http = TestBed.inject(HttpTestingController);
    const fixture = TestBed.createComponent(ConfermaPage);
    fixture.detectChanges();
    return fixture;
  }

  // Apre la pagina con un codice valido e aspetta il riquadro "non sono un robot".
  async function apriPronta() {
    const fixture = await apri(CODICE);
    http.expectOne('/api/info').flush({
      ambiente: 'Staging',
      versione: 'v1',
      chiaveAntiRobot: 'chiave',
      areaRiservata: true,
    });
    await aggiorna(fixture);
    await aggiorna(fixture);
    return fixture;
  }

  async function aggiorna(fixture: { whenStable(): Promise<unknown>; detectChanges(): void }) {
    await fixture.whenStable();
    fixture.detectChanges();
  }

  function pulsante(fixture: { nativeElement: unknown }) {
    return (fixture.nativeElement as HTMLElement).querySelector('.conferma') as HTMLButtonElement;
  }

  it('all apertura non conferma: aspetta il clic sul pulsante', async () => {
    const fixture = await apriPronta();
    const el = fixture.nativeElement as HTMLElement;
    expect(el.textContent).toContain('Clicca il pulsante per confermare');
    expect(pulsante(fixture).textContent).toContain('Conferma la mia email');
    http.expectNone('/api/soci/conferma');
  });

  it('senza il "non sono un robot" il pulsante resta spento', async () => {
    const fixture = await apri(CODICE);
    http
      .expectOne('/api/info')
      .flush({ ambiente: 'Staging', versione: 'v1', chiaveAntiRobot: '', areaRiservata: true });
    await aggiorna(fixture);

    expect(pulsante(fixture).disabled).toBe(true);
    expect((fixture.nativeElement as HTMLElement).textContent).toContain('non è disponibile');
  });

  it('al clic invia codice e token e ringrazia', async () => {
    const fixture = await apriPronta();
    pulsante(fixture).click();

    const richiesta = http.expectOne({ method: 'POST', url: '/api/soci/conferma' });
    expect(richiesta.request.body).toEqual({ codice: CODICE, tokenAntiRobot: 'token-prova' });
    richiesta.flush({ nome: 'Anna Verdi', giaConfermata: false });
    await aggiorna(fixture);

    const el = fixture.nativeElement as HTMLElement;
    expect(el.querySelector('.esito')?.textContent).toContain(
      'Grazie Anna Verdi, la tua email è confermata',
    );
    expect(el.querySelector('a.torna')?.getAttribute('href')).toBe('/');
  });

  it('se era gia confermata lo dice senza errore', async () => {
    const fixture = await apriPronta();
    pulsante(fixture).click();
    http
      .expectOne({ method: 'POST', url: '/api/soci/conferma' })
      .flush({ nome: 'Anna Verdi', giaConfermata: true });
    await aggiorna(fixture);

    const el = fixture.nativeElement as HTMLElement;
    expect(el.querySelector('.esito')?.textContent).toContain('era già confermata');
  });

  it('link senza codice: niente riquadro, niente server, link non valido', async () => {
    const fixture = await apri(null);
    await aggiorna(fixture);

    const el = fixture.nativeElement as HTMLElement;
    expect(el.querySelector('.errore')?.textContent).toContain('non valido');
    expect(el.querySelector('app-anti-robot')).toBeNull();
    http.expectNone('/api/soci/conferma');
  });

  it('codice rovinato (forma sbagliata): link non valido senza chiedere al server', async () => {
    const fixture = await apri('codice-troncato');
    await aggiorna(fixture);

    const el = fixture.nativeElement as HTMLElement;
    expect(el.querySelector('.errore')?.textContent).toContain('non valido');
    http.expectNone('/api/soci/conferma');
  });

  it('codice sconosciuto: link non valido', async () => {
    const fixture = await apriPronta();
    pulsante(fixture).click();
    http
      .expectOne({ method: 'POST', url: '/api/soci/conferma' })
      .flush(null, { status: 404, statusText: 'Not Found' });
    await aggiorna(fixture);

    const el = fixture.nativeElement as HTMLElement;
    expect(el.querySelector('.errore')?.textContent).toContain('non valido');
  });

  it('verifica anti-robot non superata: lo dice e si puo riprovare', async () => {
    const fixture = await apriPronta();
    pulsante(fixture).click();
    http
      .expectOne({ method: 'POST', url: '/api/soci/conferma' })
      .flush(
        { errors: { TokenAntiRobot: ['Verifica anti-robot non superata.'] } },
        { status: 400, statusText: 'Bad Request' },
      );
    await aggiorna(fixture);

    const el = fixture.nativeElement as HTMLElement;
    expect(el.querySelector('.errore')?.textContent).toContain('non sono un robot');
    expect(antiRobot.ricominciato).toBe(1);
    expect(pulsante(fixture).disabled).toBe(false);
  });

  it('se il server non risponde lo dice e il pulsante riprova con un token nuovo', async () => {
    const fixture = await apriPronta();
    pulsante(fixture).click();
    http
      .expectOne({ method: 'POST', url: '/api/soci/conferma' })
      .flush('errore', { status: 500, statusText: 'Errore' });
    await aggiorna(fixture);

    const el = fixture.nativeElement as HTMLElement;
    expect(el.querySelector('.errore')?.textContent).toContain('Impossibile confermare');

    pulsante(fixture).click();
    const richiesta = http.expectOne({ method: 'POST', url: '/api/soci/conferma' });
    expect(richiesta.request.body.tokenAntiRobot).toBe('token-prova-2');
    richiesta.flush({ nome: 'Anna Verdi', giaConfermata: false });
    await aggiorna(fixture);
    expect(el.querySelector('.esito')?.textContent).toContain('la tua email è confermata');
  });

  it('se la conferma dura avvisa che sta ancora lavorando', async () => {
    const fixture = await apriPronta();
    vi.useFakeTimers();
    pulsante(fixture).click();
    vi.advanceTimersByTime(10_000);
    fixture.detectChanges();

    const el = fixture.nativeElement as HTMLElement;
    expect(el.querySelector('.attesa')?.textContent).toContain('Il sistema si sta avviando');
    expect(pulsante(fixture).disabled).toBe(true);
    http
      .expectOne({ method: 'POST', url: '/api/soci/conferma' })
      .flush({ nome: 'Anna Verdi', giaConfermata: false });
    vi.useRealTimers();
  });

  it('troppe richieste da questa connessione: lo dice', async () => {
    const fixture = await apriPronta();
    pulsante(fixture).click();
    http
      .expectOne({ method: 'POST', url: '/api/soci/conferma' })
      .flush('troppe', { status: 429, statusText: 'Too Many Requests' });
    await aggiorna(fixture);

    const el = fixture.nativeElement as HTMLElement;
    expect(el.querySelector('.errore')?.textContent).toContain('Troppe richieste');
  });

  it('doppio clic sul pulsante: una sola richiesta', async () => {
    const fixture = await apriPronta();
    const pagina = fixture.componentInstance as unknown as { conferma(): void };
    pagina.conferma();
    pagina.conferma();

    http.expectOne({ method: 'POST', url: '/api/soci/conferma' });
    fixture.detectChanges();
    expect(pulsante(fixture).disabled).toBe(true);
  });
});
