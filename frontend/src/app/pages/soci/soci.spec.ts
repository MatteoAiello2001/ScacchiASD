import { provideHttpClient } from '@angular/common/http';
import { HttpTestingController, provideHttpClientTesting } from '@angular/common/http/testing';
import { TestBed } from '@angular/core/testing';
import { SociPage } from './soci';

describe('SociPage', () => {
  let http: HttpTestingController;

  beforeEach(async () => {
    await TestBed.configureTestingModule({
      imports: [SociPage],
      providers: [provideHttpClient(), provideHttpClientTesting()],
    }).compileComponents();
    http = TestBed.inject(HttpTestingController);
  });

  async function aggiorna(fixture: { whenStable(): Promise<unknown>; detectChanges(): void }) {
    await fixture.whenStable();
    fixture.detectChanges();
  }

  it('mostra i soci restituiti dal backend', async () => {
    const fixture = TestBed.createComponent(SociPage);
    http.expectOne('/api/soci').flush([{ id: 1, nome: 'Mario Rossi' }]);
    await aggiorna(fixture);

    const el = fixture.nativeElement as HTMLElement;
    expect(el.querySelector('li')?.textContent).toContain('Mario Rossi');
    expect(el.querySelector('.conteggio')?.textContent).toContain('1');
  });

  it('mentre carica mostra il caricamento e non il conteggio', async () => {
    const fixture = TestBed.createComponent(SociPage);
    fixture.detectChanges();

    const el = fixture.nativeElement as HTMLElement;
    expect(el.querySelector('.caricamento')?.textContent).toContain('Carico i soci');
    expect(el.querySelector('.conteggio')).toBeNull();
    http.expectOne('/api/soci').flush([]);
  });

  it('se il caricamento fallisce mostra l errore e Riprova ricarica la lista', async () => {
    const fixture = TestBed.createComponent(SociPage);
    http.expectOne('/api/soci').flush('errore', { status: 500, statusText: 'Errore' });
    await aggiorna(fixture);

    const el = fixture.nativeElement as HTMLElement;
    expect(el.querySelector('.errore')?.textContent).toContain(
      'Errore nel caricamento della lista dei soci',
    );

    (el.querySelector('.riprova') as HTMLButtonElement).click();
    http.expectOne('/api/soci').flush([{ id: 1, nome: 'Mario Rossi' }]);
    await aggiorna(fixture);
    expect(el.querySelector('li')?.textContent).toContain('Mario Rossi');
  });

  it('il socio salvato compare nella lista in ordine alfabetico', async () => {
    const fixture = TestBed.createComponent(SociPage);
    http.expectOne('/api/soci').flush([{ id: 1, nome: 'Zeno Bianchi' }]);
    await aggiorna(fixture);

    const pagina = fixture.componentInstance as unknown as {
      nuovoNome: string;
      aggiungiSocio(): void;
    };
    pagina.nuovoNome = 'Anna Verdi';
    pagina.aggiungiSocio();
    http.expectOne({ method: 'POST', url: '/api/soci' }).flush({ id: 2, nome: 'Anna Verdi' });
    await aggiorna(fixture);

    const nomi = Array.from((fixture.nativeElement as HTMLElement).querySelectorAll('li')).map(
      (li) => li.textContent?.trim(),
    );
    expect(nomi).toEqual(['Anna Verdi', 'Zeno Bianchi']);
    expect(pagina.nuovoNome).toBe('');
  });

  it('se il salvataggio fallisce il nome resta nel campo', async () => {
    const fixture = TestBed.createComponent(SociPage);
    http.expectOne('/api/soci').flush([]);
    await aggiorna(fixture);

    const pagina = fixture.componentInstance as unknown as {
      nuovoNome: string;
      aggiungiSocio(): void;
    };
    pagina.nuovoNome = 'Anna Verdi';
    pagina.aggiungiSocio();
    http
      .expectOne({ method: 'POST', url: '/api/soci' })
      .flush('errore', { status: 500, statusText: 'Errore' });
    await aggiorna(fixture);

    expect((fixture.nativeElement as HTMLElement).querySelector('.errore')?.textContent).toContain(
      'Impossibile salvare il socio',
    );
    expect(pagina.nuovoNome).toBe('Anna Verdi');
  });
});
