import { provideHttpClient } from '@angular/common/http';
import { HttpTestingController, provideHttpClientTesting } from '@angular/common/http/testing';
import { TestBed } from '@angular/core/testing';
import { provideRouter } from '@angular/router';
import { App } from './app';

describe('App', () => {
  let http: HttpTestingController;

  beforeEach(async () => {
    await TestBed.configureTestingModule({
      imports: [App],
      providers: [provideHttpClient(), provideHttpClientTesting(), provideRouter([])],
    }).compileComponents();
    http = TestBed.inject(HttpTestingController);
  });

  // Crea l'app; con pronto=true il ping al database (/api/stato) risponde subito.
  async function crea(ambiente: string, versione: string, pronto = true) {
    const fixture = TestBed.createComponent(App);
    http.expectOne('/api/info').flush({ ambiente, versione });
    if (pronto) http.expectOne('/api/stato').flush({ stato: 'pronto' });
    await fixture.whenStable();
    fixture.detectChanges();
    return fixture;
  }

  it('mostra il titolo quando il database e pronto', async () => {
    const fixture = await crea('Production', 'v1.0.0');
    const el = fixture.nativeElement as HTMLElement;
    expect(el.querySelector('header h1')?.textContent).toContain('ScacchiASD');
  });

  it('in fondo c e il link all area riservata e il logo riporta al form', async () => {
    const el = (await crea('Production', 'v1.0.0')).nativeElement as HTMLElement;
    expect(el.querySelector('footer a')?.getAttribute('href')).toBe('/admin/soci');
    expect(el.querySelector('header a.home')?.getAttribute('href')).toBe('/');
  });

  it('in staging mostra la scritta STAGING e la versione', async () => {
    const el = (await crea('Staging', 'v1.0.0-2-g9f42997')).nativeElement as HTMLElement;
    expect(el.querySelector('.ambiente')?.textContent).toContain('Staging');
    expect(el.querySelector('.versione')?.textContent).toContain('v1.0.0-2-g9f42997');
  });

  it('in prod mostra solo la versione, senza scritta', async () => {
    const el = (await crea('Production', 'v1.0.0')).nativeElement as HTMLElement;
    expect(el.querySelector('.ambiente')).toBeNull();
    expect(el.querySelector('.versione')?.textContent).toContain('v1.0.0');
  });

  it('finche il database non risponde non mostra l app', async () => {
    const fixture = await crea('Production', 'v1.0.0', false);
    const el = fixture.nativeElement as HTMLElement;
    expect(el.querySelector('header')).toBeNull();
    http.expectOne('/api/stato').flush({ stato: 'pronto' });
    await fixture.whenStable();
    fixture.detectChanges();
    expect(el.querySelector('header')).not.toBeNull();
  });

  it('se il database non risponde mostra l errore e Riprova ritenta', async () => {
    const fixture = await crea('Production', 'v1.0.0', false);
    http.expectOne('/api/stato').flush('errore', { status: 500, statusText: 'Errore' });
    await fixture.whenStable();
    fixture.detectChanges();

    const el = fixture.nativeElement as HTMLElement;
    expect(el.querySelector('.avvio-errore')?.textContent).toContain('non raggiungibile');

    (el.querySelector('.riprova') as HTMLButtonElement).click();
    http.expectOne('/api/stato').flush({ stato: 'pronto' });
    await fixture.whenStable();
    fixture.detectChanges();
    expect(el.querySelector('header')).not.toBeNull();
  });
});
