import { provideHttpClient } from '@angular/common/http';
import { HttpTestingController, provideHttpClientTesting } from '@angular/common/http/testing';
import { TestBed } from '@angular/core/testing';
import { provideRouter } from '@angular/router';
import { AntiRobotService } from '../../../services/anti-robot.service';
import { AntiRobotFinto } from '../../../../testing/anti-robot-finto';
import { SociPage } from './soci';

describe('SociPage', () => {
  let http: HttpTestingController;
  let antiRobot: AntiRobotFinto;

  beforeEach(async () => {
    antiRobot = new AntiRobotFinto();
    await TestBed.configureTestingModule({
      imports: [SociPage],
      providers: [
        provideHttpClient(),
        provideHttpClientTesting(),
        provideRouter([]),
        { provide: AntiRobotService, useValue: antiRobot },
      ],
    }).compileComponents();
    http = TestBed.inject(HttpTestingController);
  });

  async function aggiorna(fixture: { whenStable(): Promise<unknown>; detectChanges(): void }) {
    await fixture.whenStable();
    fixture.detectChanges();
  }

  // Apre la pagina: /api/info dice se l'area riservata e' attiva e da' la chiave del riquadro
  // "non sono un robot"; il riquadro finto da' subito il token e parte la richiesta della lista.
  async function apri(areaRiservata = true, chiaveAntiRobot = 'chiave') {
    const fixture = TestBed.createComponent(SociPage);
    http
      .expectOne('/api/info')
      .flush({ ambiente: 'Staging', versione: 'v1', chiaveAntiRobot, areaRiservata });
    await aggiorna(fixture);
    await aggiorna(fixture);
    return fixture;
  }

  it('chiede la lista con il token "non sono un robot" e mostra i soci', async () => {
    const fixture = await apri();
    const richiesta = http.expectOne('/api/soci');
    expect(richiesta.request.headers.get('X-AntiRobot')).toBe('token-prova');
    richiesta.flush([{ id: 1, nome: 'Mario Rossi', email: 'mario@esempio.it' }]);
    await aggiorna(fixture);

    const el = fixture.nativeElement as HTMLElement;
    expect(el.querySelector('tbody .nome')?.textContent).toContain('Mario Rossi');
    expect(el.querySelector('tbody .email')?.textContent).toContain('mario@esempio.it');
    expect(el.querySelector('.conteggio')?.textContent).toContain('1');
    expect(el.querySelector('app-anti-robot')).toBeNull();
  });

  it('senza "non sono un robot" non chiede la lista e dice che non e disponibile', async () => {
    const fixture = await apri(true, '');

    const el = fixture.nativeElement as HTMLElement;
    expect(el.textContent).toContain('Per vedere la lista conferma di non essere un robot');
    expect(el.textContent).toContain('non è disponibile');
    http.expectNone('/api/soci');
  });

  it('un socio senza email mostra un trattino', async () => {
    const fixture = await apri();
    http.expectOne('/api/soci').flush([{ id: 1, nome: 'Vecchio Socio', email: null }]);
    await aggiorna(fixture);

    const el = fixture.nativeElement as HTMLElement;
    expect(el.querySelector('tbody .nome')?.textContent).toContain('Vecchio Socio');
    expect(el.querySelector('tbody .email')?.textContent?.trim()).toBe('—');
  });

  it('mostra se l email e confermata e quando', async () => {
    const fixture = await apri();
    http.expectOne('/api/soci').flush([
      {
        id: 1,
        nome: 'Anna Verdi',
        email: 'anna@esempio.it',
        dataCreazione: '2026-12-06T20:00:00+00:00',
        emailConfermata: true,
        dataConferma: '2026-12-06T20:05:00+00:00',
        confermaPrevista: true,
      },
      {
        id: 2,
        nome: 'Mario Rossi',
        email: 'mario@esempio.it',
        dataCreazione: '2026-12-06T21:00:00+00:00',
        emailConfermata: false,
        dataConferma: null,
        confermaPrevista: true,
      },
      {
        id: 3,
        nome: 'Vecchio Socio',
        email: null,
        dataCreazione: '2026-12-13T22:00:00+00:00',
        emailConfermata: false,
        dataConferma: null,
        confermaPrevista: false,
      },
    ]);
    await aggiorna(fixture);

    const righe = (fixture.nativeElement as HTMLElement).querySelectorAll('tbody tr');
    expect(righe[0].querySelector('.stato')?.textContent).toContain('Sì');
    expect(righe[0].textContent).toContain('06/12/2026');
    expect(righe[1].querySelector('.stato')?.textContent).toContain('Da confermare');
    expect(righe[1].querySelectorAll('.data')[1].textContent?.trim()).toBe('—');
    // Inserito prima della conferma email: ne' "Si'" ne' "Da confermare".
    expect(righe[2].querySelector('.stato')).toBeNull();
    expect(righe[2].querySelector('.nessuna')?.textContent?.trim()).toBe('—');
    // La data di creazione c'e' sempre, anche per i soci vecchi.
    expect(righe[2].querySelectorAll('.data')[0].textContent).toContain('13/12/2026');
  });

  it('mentre carica mostra il caricamento e non il conteggio', async () => {
    const fixture = await apri();

    const el = fixture.nativeElement as HTMLElement;
    expect(el.querySelector('.caricamento')?.textContent).toContain('Carico i soci');
    expect(el.querySelector('.conteggio')).toBeNull();
    http.expectOne('/api/soci').flush([]);
  });

  it('se il caricamento fallisce lo dice e Riprova ricarica con un token nuovo', async () => {
    const fixture = await apri();
    http.expectOne('/api/soci').flush('errore', { status: 500, statusText: 'Errore' });
    await aggiorna(fixture);

    const el = fixture.nativeElement as HTMLElement;
    expect(el.querySelector('.errore')?.textContent).toContain(
      'Errore nel caricamento della lista dei soci',
    );
    expect(antiRobot.ricominciato).toBe(1);
    // Il token nuovo non fa ripartire la lista da sola: si riprova con il pulsante.
    http.expectNone('/api/soci');

    (el.querySelector('.riprova') as HTMLButtonElement).click();
    const richiesta = http.expectOne('/api/soci');
    expect(richiesta.request.headers.get('X-AntiRobot')).toBe('token-prova-2');
    richiesta.flush([{ id: 1, nome: 'Mario Rossi', email: null }]);
    await aggiorna(fixture);
    expect(el.querySelector('tbody .nome')?.textContent).toContain('Mario Rossi');
  });

  it('se il caricamento dura avvisa che sta ancora lavorando', async () => {
    const fixture = await apri();
    http.expectOne('/api/soci').flush('errore', { status: 500, statusText: 'Errore' });
    await aggiorna(fixture);

    vi.useFakeTimers();
    (fixture.nativeElement as HTMLElement).querySelector<HTMLButtonElement>('.riprova')!.click();
    vi.advanceTimersByTime(10_000);
    fixture.detectChanges();

    const el = fixture.nativeElement as HTMLElement;
    expect(el.querySelector('.caricamento')?.textContent).toContain('Il sistema si sta avviando');
    http.expectOne('/api/soci').flush([]);
    vi.useRealTimers();
  });

  it('verifica anti-robot non superata: lo dice', async () => {
    const fixture = await apri();
    http
      .expectOne('/api/soci')
      .flush(
        { errors: { TokenAntiRobot: ['Verifica anti-robot non superata.'] } },
        { status: 400, statusText: 'Bad Request' },
      );
    await aggiorna(fixture);

    const el = fixture.nativeElement as HTMLElement;
    expect(el.querySelector('.errore')?.textContent).toContain('non sono un robot');
    expect(el.querySelector('.riprova')).not.toBeNull();
  });

  it('mostra la scritta Area riservata', async () => {
    const fixture = await apri();
    http.expectOne('/api/soci').flush([]);
    await aggiorna(fixture);

    const el = fixture.nativeElement as HTMLElement;
    expect(el.querySelector('.area-riservata')?.textContent).toContain('Area riservata');
    expect(el.querySelector('form')).toBeNull();
    expect(el.querySelector('a.torna')?.getAttribute('href')).toBe('/');
  });

  it('dove l area riservata e spenta non chiede la lista e lo dice', async () => {
    const fixture = await apri(false);

    const el = fixture.nativeElement as HTMLElement;
    expect(el.textContent).toContain('non è ancora disponibile');
    expect(el.querySelector('app-anti-robot')).toBeNull();
    http.expectNone('/api/soci');
  });

  it('troppe richieste da questa connessione: lo dice', async () => {
    const fixture = await apri();
    http.expectOne('/api/soci').flush('troppe', { status: 429, statusText: 'Too Many Requests' });
    await aggiorna(fixture);

    const el = fixture.nativeElement as HTMLElement;
    expect(el.querySelector('.errore')?.textContent).toContain('Troppe richieste');
  });
});
