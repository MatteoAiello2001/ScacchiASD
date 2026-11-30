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

  type Pagina = { nuovoNome: string; nuovaEmail: string; aggiungiSocio(): void };

  it('mostra i soci con la loro email', async () => {
    const fixture = TestBed.createComponent(SociPage);
    http.expectOne('/api/soci').flush([{ id: 1, nome: 'Mario Rossi', email: 'mario@esempio.it' }]);
    await aggiorna(fixture);

    const el = fixture.nativeElement as HTMLElement;
    expect(el.querySelector('li .nome')?.textContent).toContain('Mario Rossi');
    expect(el.querySelector('li .email')?.textContent).toContain('mario@esempio.it');
    expect(el.querySelector('.conteggio')?.textContent).toContain('1');
  });

  it('un socio senza email mostra solo il nome', async () => {
    const fixture = TestBed.createComponent(SociPage);
    http.expectOne('/api/soci').flush([{ id: 1, nome: 'Vecchio Socio', email: null }]);
    await aggiorna(fixture);

    const el = fixture.nativeElement as HTMLElement;
    expect(el.querySelector('li .nome')?.textContent).toContain('Vecchio Socio');
    expect(el.querySelector('li .email')).toBeNull();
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
    http.expectOne('/api/soci').flush([{ id: 1, nome: 'Mario Rossi', email: null }]);
    await aggiorna(fixture);
    expect(el.querySelector('li .nome')?.textContent).toContain('Mario Rossi');
  });

  it('salva nome ed email, aggiunge il socio alla lista e conferma l invio', async () => {
    const fixture = TestBed.createComponent(SociPage);
    http.expectOne('/api/soci').flush([{ id: 1, nome: 'Zeno Bianchi', email: null }]);
    await aggiorna(fixture);

    const pagina = fixture.componentInstance as unknown as Pagina;
    pagina.nuovoNome = 'Anna Verdi';
    pagina.nuovaEmail = 'anna@esempio.it';
    pagina.aggiungiSocio();
    const richiesta = http.expectOne({ method: 'POST', url: '/api/soci' });
    expect(richiesta.request.body).toEqual({ nome: 'Anna Verdi', email: 'anna@esempio.it' });
    richiesta.flush({
      socio: { id: 2, nome: 'Anna Verdi', email: 'anna@esempio.it' },
      emailInviata: true,
    });
    await aggiorna(fixture);

    const el = fixture.nativeElement as HTMLElement;
    const nomi = Array.from(el.querySelectorAll('li .nome')).map((n) => n.textContent?.trim());
    expect(nomi).toEqual(['Anna Verdi', 'Zeno Bianchi']);
    expect(el.querySelector('.esito')?.textContent).toContain('email inviata a anna@esempio.it');
    expect(pagina.nuovoNome).toBe('');
    expect(pagina.nuovaEmail).toBe('');
  });

  it('se l email non parte il socio resta salvato e lo dice', async () => {
    const fixture = TestBed.createComponent(SociPage);
    http.expectOne('/api/soci').flush([]);
    await aggiorna(fixture);

    const pagina = fixture.componentInstance as unknown as Pagina;
    pagina.nuovoNome = 'Anna Verdi';
    pagina.nuovaEmail = 'anna@esempio.it';
    pagina.aggiungiSocio();
    http.expectOne({ method: 'POST', url: '/api/soci' }).flush({
      socio: { id: 2, nome: 'Anna Verdi', email: 'anna@esempio.it' },
      emailInviata: false,
    });
    await aggiorna(fixture);

    const el = fixture.nativeElement as HTMLElement;
    expect(el.querySelector('li .nome')?.textContent).toContain('Anna Verdi');
    expect(el.querySelector('.errore')?.textContent).toContain("l'email non è stata inviata");
  });

  it('se il salvataggio fallisce nome ed email restano nei campi', async () => {
    const fixture = TestBed.createComponent(SociPage);
    http.expectOne('/api/soci').flush([]);
    await aggiorna(fixture);

    const pagina = fixture.componentInstance as unknown as Pagina;
    pagina.nuovoNome = 'Anna Verdi';
    pagina.nuovaEmail = 'anna@esempio.it';
    pagina.aggiungiSocio();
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
});
