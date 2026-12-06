import { provideHttpClient } from '@angular/common/http';
import { HttpTestingController, provideHttpClientTesting } from '@angular/common/http/testing';
import { TestBed } from '@angular/core/testing';
import { AntiRobotService } from '../../services/anti-robot.service';
import { AntiRobotFinto } from '../../../testing/anti-robot-finto';
import { AntiRobotComponent } from './anti-robot';

describe('AntiRobotComponent', () => {
  let http: HttpTestingController;
  let antiRobot: AntiRobotFinto;

  beforeEach(async () => {
    antiRobot = new AntiRobotFinto();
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

  async function aggiorna(fixture: { whenStable(): Promise<unknown>; detectChanges(): void }) {
    await fixture.whenStable();
    fixture.detectChanges();
  }

  // Crea il riquadro e raccoglie i token che passa alla pagina.
  function crea() {
    const fixture = TestBed.createComponent(AntiRobotComponent);
    const token: (string | null)[] = [];
    fixture.componentInstance.token.subscribe((t) => token.push(t));
    fixture.detectChanges();
    return { fixture, token };
  }

  function info(chiaveAntiRobot: string) {
    http
      .expectOne('/api/info')
      .flush({ ambiente: 'Staging', versione: 'v1', chiaveAntiRobot, areaRiservata: true });
  }

  it('con la chiave mostra il riquadro e passa il token', async () => {
    const { fixture, token } = crea();
    info('chiave');
    await aggiorna(fixture);

    expect(token).toEqual(['token-prova']);
    expect((fixture.nativeElement as HTMLElement).querySelector('.errore')).toBeNull();
  });

  it('ricomincia: il token usato non vale piu e ne arriva uno nuovo', async () => {
    const { fixture, token } = crea();
    info('chiave');
    await aggiorna(fixture);

    fixture.componentInstance.ricomincia();
    expect(antiRobot.ricominciato).toBe(1);
    expect(token).toEqual(['token-prova', null, 'token-prova-2']);
  });

  it('senza chiave dice che la verifica non e disponibile', async () => {
    const { fixture, token } = crea();
    info('');
    await aggiorna(fixture);

    expect((fixture.nativeElement as HTMLElement).querySelector('.errore')?.textContent).toContain(
      'non è disponibile',
    );
    expect(token).toEqual([]);
  });

  it('se /api/info non risponde dice che la verifica non e disponibile', async () => {
    const { fixture } = crea();
    http.expectOne('/api/info').flush('errore', { status: 500, statusText: 'Errore' });
    await aggiorna(fixture);

    expect((fixture.nativeElement as HTMLElement).querySelector('.errore')?.textContent).toContain(
      'non è disponibile',
    );
  });

  it('se lo script di Cloudflare non arriva dice di ricaricare la pagina', async () => {
    antiRobot.mostra = () => Promise.reject(new Error('rete'));
    const { fixture } = crea();
    info('chiave');
    await aggiorna(fixture);
    await aggiorna(fixture);

    expect((fixture.nativeElement as HTMLElement).querySelector('.errore')?.textContent).toContain(
      'Ricarica la pagina',
    );
  });

  it('uscendo dalla pagina il riquadro viene tolto', async () => {
    const { fixture } = crea();
    info('chiave');
    await aggiorna(fixture);

    fixture.destroy();
    expect(antiRobot.tolto).toBe(1);
  });

  it('se lo spazio e meno di 300px usa il formato compatto', async () => {
    const { fixture } = crea();
    const riquadro = (fixture.nativeElement as HTMLElement).querySelector('.riquadro')!;
    Object.defineProperty(riquadro, 'clientWidth', { value: 250 });
    info('chiave');
    await aggiorna(fixture);
    expect(antiRobot.compatto).toBe(true);
  });

  it('con spazio sufficiente usa il formato normale', async () => {
    const { fixture } = crea();
    const riquadro = (fixture.nativeElement as HTMLElement).querySelector('.riquadro')!;
    Object.defineProperty(riquadro, 'clientWidth', { value: 400 });
    info('chiave');
    await aggiorna(fixture);
    expect(antiRobot.compatto).toBe(false);
  });
});
