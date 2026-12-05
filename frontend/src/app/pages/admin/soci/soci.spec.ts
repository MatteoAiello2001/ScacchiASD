import { provideHttpClient } from '@angular/common/http';
import { HttpTestingController, provideHttpClientTesting } from '@angular/common/http/testing';
import { TestBed } from '@angular/core/testing';
import { provideRouter } from '@angular/router';
import { SociPage } from './soci';

describe('SociPage', () => {
  let http: HttpTestingController;

  beforeEach(async () => {
    await TestBed.configureTestingModule({
      imports: [SociPage],
      providers: [provideHttpClient(), provideHttpClientTesting(), provideRouter([])],
    }).compileComponents();
    http = TestBed.inject(HttpTestingController);
  });

  // Prima di caricare la lista la pagina chiede a /api/info se l'area riservata e' attiva.
  function crea(areaRiservata = true) {
    const fixture = TestBed.createComponent(SociPage);
    http
      .expectOne('/api/info')
      .flush({ ambiente: 'Staging', versione: 'v1', chiaveAntiRobot: '', areaRiservata });
    return fixture;
  }

  async function aggiorna(fixture: { whenStable(): Promise<unknown>; detectChanges(): void }) {
    await fixture.whenStable();
    fixture.detectChanges();
  }

  it('mostra i soci con la loro email', async () => {
    const fixture = crea();
    http.expectOne('/api/soci').flush([{ id: 1, nome: 'Mario Rossi', email: 'mario@esempio.it' }]);
    await aggiorna(fixture);

    const el = fixture.nativeElement as HTMLElement;
    expect(el.querySelector('li .nome')?.textContent).toContain('Mario Rossi');
    expect(el.querySelector('li .email')?.textContent).toContain('mario@esempio.it');
    expect(el.querySelector('.conteggio')?.textContent).toContain('1');
  });

  it('un socio senza email mostra solo il nome', async () => {
    const fixture = crea();
    http.expectOne('/api/soci').flush([{ id: 1, nome: 'Vecchio Socio', email: null }]);
    await aggiorna(fixture);

    const el = fixture.nativeElement as HTMLElement;
    expect(el.querySelector('li .nome')?.textContent).toContain('Vecchio Socio');
    expect(el.querySelector('li .email')).toBeNull();
  });

  it('mentre carica mostra il caricamento e non il conteggio', async () => {
    const fixture = crea();
    fixture.detectChanges();

    const el = fixture.nativeElement as HTMLElement;
    expect(el.querySelector('.caricamento')?.textContent).toContain('Carico i soci');
    expect(el.querySelector('.conteggio')).toBeNull();
    http.expectOne('/api/soci').flush([]);
  });

  it('se il caricamento dura avvisa che sta ancora lavorando', () => {
    vi.useFakeTimers();
    const fixture = crea();
    fixture.detectChanges();
    vi.advanceTimersByTime(10_000);
    fixture.detectChanges();

    const el = fixture.nativeElement as HTMLElement;
    expect(el.querySelector('.caricamento')?.textContent).toContain('ancora qualche secondo');
    http.expectOne('/api/soci').flush([]);
    vi.useRealTimers();
  });

  it('se il caricamento fallisce mostra l errore e Riprova ricarica la lista', async () => {
    const fixture = crea();
    http.expectOne('/api/soci').flush('errore', { status: 500, statusText: 'Errore' });
    await aggiorna(fixture);

    const el = fixture.nativeElement as HTMLElement;
    expect(el.querySelector('.errore')?.textContent).toContain(
      'Errore nel caricamento della lista dei soci',
    );

    (el.querySelector('.riprova') as HTMLButtonElement).click();
    http.expectOne('/api/soci').flush([{ id: 1, nome: 'Mario Rossi', email: null }]);
    await aggiorna(fixture);
    expect(el.querySelector('li .nome')?.textContent).toContain('Mario Rossi');
  });

  it('mostra la scritta Area riservata', async () => {
    const fixture = crea();
    http.expectOne('/api/soci').flush([]);
    await aggiorna(fixture);

    const el = fixture.nativeElement as HTMLElement;
    expect(el.querySelector('.area-riservata')?.textContent).toContain('Area riservata');
    expect(el.querySelector('form')).toBeNull();
    expect(el.querySelector('a.torna')?.getAttribute('href')).toBe('/');
  });

  it('dove l area riservata e spenta non chiede la lista e lo dice', async () => {
    const fixture = crea(false);
    await aggiorna(fixture);

    const el = fixture.nativeElement as HTMLElement;
    expect(el.textContent).toContain('non è ancora disponibile');
    http.expectNone('/api/soci');
  });
});
