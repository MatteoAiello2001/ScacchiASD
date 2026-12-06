import { provideHttpClient } from '@angular/common/http';
import { HttpTestingController, provideHttpClientTesting } from '@angular/common/http/testing';
import { TestBed } from '@angular/core/testing';
import { ActivatedRoute, convertToParamMap, provideRouter } from '@angular/router';
import { ConfermaPage } from './conferma';

describe('ConfermaPage', () => {
  let http: HttpTestingController;

  // Apre la pagina come se arrivasse dal link dell'email (/conferma?codice=...).
  async function apri(codice: string | null) {
    await TestBed.configureTestingModule({
      imports: [ConfermaPage],
      providers: [
        provideHttpClient(),
        provideHttpClientTesting(),
        provideRouter([]),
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

  async function aggiorna(fixture: { whenStable(): Promise<unknown>; detectChanges(): void }) {
    await fixture.whenStable();
    fixture.detectChanges();
  }

  it('conferma appena si apre e ringrazia', async () => {
    const fixture = await apri('codice-segreto');
    const el = fixture.nativeElement as HTMLElement;
    expect(el.querySelector('.caricamento')?.textContent).toContain('Confermo');

    const richiesta = http.expectOne({ method: 'POST', url: '/api/soci/conferma' });
    expect(richiesta.request.body).toEqual({ codice: 'codice-segreto' });
    richiesta.flush({ nome: 'Anna Verdi', giaConfermata: false });
    await aggiorna(fixture);

    expect(el.querySelector('.esito')?.textContent).toContain(
      'Grazie Anna Verdi, la tua email è confermata',
    );
  });

  it('se era gia confermata lo dice senza errore', async () => {
    const fixture = await apri('codice-segreto');
    http
      .expectOne({ method: 'POST', url: '/api/soci/conferma' })
      .flush({ nome: 'Anna Verdi', giaConfermata: true });
    await aggiorna(fixture);

    const el = fixture.nativeElement as HTMLElement;
    expect(el.querySelector('.esito')?.textContent).toContain('era già confermata');
  });

  it('link senza codice: non chiede niente al server e dice che non e valido', async () => {
    const fixture = await apri(null);
    await aggiorna(fixture);

    const el = fixture.nativeElement as HTMLElement;
    expect(el.querySelector('.errore')?.textContent).toContain('non valido');
    http.expectNone('/api/soci/conferma');
  });

  it('codice sconosciuto: link non valido', async () => {
    const fixture = await apri('codice-sbagliato');
    http
      .expectOne({ method: 'POST', url: '/api/soci/conferma' })
      .flush(null, { status: 404, statusText: 'Not Found' });
    await aggiorna(fixture);

    const el = fixture.nativeElement as HTMLElement;
    expect(el.querySelector('.errore')?.textContent).toContain('non valido');
  });

  it('se il server non risponde mostra l errore e Riprova ritenta', async () => {
    const fixture = await apri('codice-segreto');
    http
      .expectOne({ method: 'POST', url: '/api/soci/conferma' })
      .flush('errore', { status: 500, statusText: 'Errore' });
    await aggiorna(fixture);

    const el = fixture.nativeElement as HTMLElement;
    expect(el.querySelector('.errore')?.textContent).toContain('Impossibile confermare');

    (el.querySelector('.riprova') as HTMLButtonElement).click();
    http
      .expectOne({ method: 'POST', url: '/api/soci/conferma' })
      .flush({ nome: 'Anna Verdi', giaConfermata: false });
    await aggiorna(fixture);
    expect(el.querySelector('.esito')?.textContent).toContain('la tua email è confermata');
  });
});
