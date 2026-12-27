import { provideHttpClient } from '@angular/common/http';
import { HttpTestingController, provideHttpClientTesting } from '@angular/common/http/testing';
import { TestBed } from '@angular/core/testing';
import { AntiRobotService } from '../../services/anti-robot.service';
import { FakeAntiRobot } from '../../../testing/fake-anti-robot';
import { AntiRobotComponent } from './anti-robot';

describe('AntiRobotComponent', () => {
  let http: HttpTestingController;
  let antiRobot: FakeAntiRobot;

  beforeEach(async () => {
    antiRobot = new FakeAntiRobot();
    await TestBed.configureTestingModule({
      imports: [AntiRobotComponent],
      providers: [
        provideHttpClient(),
        provideHttpClientTesting(),
        { provide: AntiRobotService, useValue: antiRobot },
      ],
    }).compileComponents();
    http = TestBed.inject(HttpTestingController);
  });

  async function update(fixture: { whenStable(): Promise<unknown>; detectChanges(): void }) {
    await fixture.whenStable();
    fixture.detectChanges();
  }

  // Crea il riquadro e raccoglie i token che passa alla pagina.
  function create() {
    const fixture = TestBed.createComponent(AntiRobotComponent);
    const token: (string | null)[] = [];
    fixture.componentInstance.token.subscribe((t) => token.push(t));
    fixture.detectChanges();
    return { fixture, token };
  }

  function info(antiRobotKey: string) {
    http
      .expectOne('/api/info')
      .flush({ environment: 'Staging', version: 'v1', antiRobotKey, reservedArea: true });
  }

  it('con la chiave mostra il riquadro e passa il token', async () => {
    const { fixture, token } = create();
    info('chiave');
    await update(fixture);

    expect(token).toEqual(['token-prova']);
    expect((fixture.nativeElement as HTMLElement).querySelector('.error')).toBeNull();
  });

  it('ricomincia: il token usato non vale piu e ne arriva uno nuovo', async () => {
    const { fixture, token } = create();
    info('chiave');
    await update(fixture);

    fixture.componentInstance.reset();
    expect(antiRobot.resetCount).toBe(1);
    expect(token).toEqual(['token-prova', null, 'token-prova-2']);
  });

  it('senza chiave dice che la verifica non e disponibile', async () => {
    const { fixture, token } = create();
    info('');
    await update(fixture);

    expect((fixture.nativeElement as HTMLElement).querySelector('.error')?.textContent).toContain(
      'non è disponibile',
    );
    expect(token).toEqual([]);
  });

  it('se /api/info non risponde dice che la verifica non e disponibile', async () => {
    const { fixture } = create();
    http.expectOne('/api/info').flush('error', { status: 500, statusText: 'Errore' });
    await update(fixture);

    expect((fixture.nativeElement as HTMLElement).querySelector('.error')?.textContent).toContain(
      'non è disponibile',
    );
  });

  it('se lo script di Cloudflare non arriva dice di ricaricare la pagina', async () => {
    antiRobot.show = () => Promise.reject(new Error('rete'));
    const { fixture } = create();
    info('chiave');
    await update(fixture);
    await update(fixture);

    expect((fixture.nativeElement as HTMLElement).querySelector('.error')?.textContent).toContain(
      'Ricarica la pagina',
    );
  });

  it('uscendo dalla pagina il riquadro viene tolto', async () => {
    const { fixture } = create();
    info('chiave');
    await update(fixture);

    fixture.destroy();
    expect(antiRobot.removeCount).toBe(1);
  });

  it('se lo spazio e meno di 300px usa il formato compatto', async () => {
    const { fixture } = create();
    const widget = (fixture.nativeElement as HTMLElement).querySelector('.widget')!;
    Object.defineProperty(widget, 'clientWidth', { value: 250 });
    info('chiave');
    await update(fixture);
    expect(antiRobot.compact).toBe(true);
  });

  it('con spazio sufficiente usa il formato normale', async () => {
    const { fixture } = create();
    const widget = (fixture.nativeElement as HTMLElement).querySelector('.widget')!;
    Object.defineProperty(widget, 'clientWidth', { value: 400 });
    info('chiave');
    await update(fixture);
    expect(antiRobot.compact).toBe(false);
  });
});
