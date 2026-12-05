import { provideHttpClient } from '@angular/common/http';
import { HttpTestingController, provideHttpClientTesting } from '@angular/common/http/testing';
import { TestBed } from '@angular/core/testing';
import { IscrizionePage } from './iscrizione';

describe('IscrizionePage', () => {
  let http: HttpTestingController;

  beforeEach(async () => {
    await TestBed.configureTestingModule({
      imports: [IscrizionePage],
      providers: [provideHttpClient(), provideHttpClientTesting()],
    }).compileComponents();
    http = TestBed.inject(HttpTestingController);
  });

  async function aggiorna(fixture: { whenStable(): Promise<unknown>; detectChanges(): void }) {
    await fixture.whenStable();
    fixture.detectChanges();
  }

  type Pagina = { nuovoNome: string; nuovaEmail: string; aggiungiSocio(): void };

  function compila(nome: string, email: string) {
    const fixture = TestBed.createComponent(IscrizionePage);
    const pagina = fixture.componentInstance as unknown as Pagina;
    pagina.nuovoNome = nome;
    pagina.nuovaEmail = email;
    pagina.aggiungiSocio();
    return { fixture, pagina };
  }

  it('non mostra la lista dei soci e non la chiede al server', async () => {
    const fixture = TestBed.createComponent(IscrizionePage);
    await aggiorna(fixture);

    const el = fixture.nativeElement as HTMLElement;
    expect(el.querySelector('form')).not.toBeNull();
    expect(el.querySelector('ul')).toBeNull();
    http.expectNone('/api/soci');
  });

  it('salva nome ed email, conferma l invio e svuota i campi', async () => {
    const { fixture, pagina } = compila('Anna Verdi', 'anna@esempio.it');
    const richiesta = http.expectOne({ method: 'POST', url: '/api/soci' });
    expect(richiesta.request.body).toEqual({ nome: 'Anna Verdi', email: 'anna@esempio.it' });
    richiesta.flush({
      socio: { id: 2, nome: 'Anna Verdi', email: 'anna@esempio.it' },
      emailInviata: true,
    });
    await aggiorna(fixture);

    const el = fixture.nativeElement as HTMLElement;
    expect(el.querySelector('.esito')?.textContent).toContain('email inviata a anna@esempio.it');
    expect(pagina.nuovoNome).toBe('');
    expect(pagina.nuovaEmail).toBe('');
  });

  it('se il salvataggio dura avvisa che sta ancora lavorando', () => {
    vi.useFakeTimers();
    const { fixture } = compila('Anna Verdi', 'anna@esempio.it');
    vi.advanceTimersByTime(10_000);
    fixture.detectChanges();

    const el = fixture.nativeElement as HTMLElement;
    expect(el.querySelector('.attesa')?.textContent).toContain('Ancora qualche secondo');
    http.expectOne({ method: 'POST', url: '/api/soci' }).flush({
      socio: { id: 2, nome: 'Anna Verdi', email: 'anna@esempio.it' },
      emailInviata: true,
    });
    vi.useRealTimers();
  });

  it('se l email non parte il socio resta salvato e lo dice', async () => {
    const { fixture } = compila('Anna Verdi', 'anna@esempio.it');
    http.expectOne({ method: 'POST', url: '/api/soci' }).flush({
      socio: { id: 2, nome: 'Anna Verdi', email: 'anna@esempio.it' },
      emailInviata: false,
    });
    await aggiorna(fixture);

    const el = fixture.nativeElement as HTMLElement;
    expect(el.querySelector('.errore')?.textContent).toContain("l'email non è stata inviata");
  });

  it('se il salvataggio fallisce nome ed email restano nei campi', async () => {
    const { fixture, pagina } = compila('Anna Verdi', 'anna@esempio.it');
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
