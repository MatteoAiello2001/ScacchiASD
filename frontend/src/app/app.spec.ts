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

  async function create(environment: string, version: string, reservedArea = true) {
    const fixture = TestBed.createComponent(App);
    http
      .expectOne('/api/info')
      .flush({ environment, version, antiRobotKey: 'chiave', reservedArea });
    await fixture.whenStable();
    fixture.detectChanges();
    return fixture;
  }

  it('si apre subito senza chiedere niente al database', async () => {
    const el = (await create('Production', 'v1.0.0')).nativeElement as HTMLElement;
    expect(el.querySelector('header h1')?.textContent).toContain('ScacchiASD');
    http.verify();
  });

  it('in fondo c e il link all area riservata e il logo riporta al form', async () => {
    const el = (await create('Production', 'v1.0.0')).nativeElement as HTMLElement;
    expect(el.querySelector('footer a')?.getAttribute('href')).toBe('/admin/soci');
    expect(el.querySelector('header a.home')?.getAttribute('href')).toBe('/');
  });

  it('dove l area riservata e spenta non c e il link', async () => {
    const el = (await create('Production', 'v1.0.0', false)).nativeElement as HTMLElement;
    expect(el.querySelector('footer a')).toBeNull();
  });

  it('in staging mostra la scritta STAGING e la versione', async () => {
    const el = (await create('Staging', 'v1.0.0-2-g9f42997')).nativeElement as HTMLElement;
    expect(el.querySelector('.environment')?.textContent).toContain('Staging');
    expect(el.querySelector('.version')?.textContent).toContain('v1.0.0-2-g9f42997');
  });

  it('in prod mostra solo la versione, senza scritta', async () => {
    const el = (await create('Production', 'v1.0.0')).nativeElement as HTMLElement;
    expect(el.querySelector('.environment')).toBeNull();
    expect(el.querySelector('.version')?.textContent).toContain('v1.0.0');
  });
});
