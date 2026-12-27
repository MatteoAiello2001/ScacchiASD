// Per i test, al posto del vero riquadro di Cloudflare: da' subito un token e conta i reset.
// Si usa con { provide: AntiRobotService, useValue: new FakeAntiRobot() }.
export class FakeAntiRobot {
  resetCount = 0;
  removeCount = 0;
  // Formato chiesto all'ultimo show (compatto per gli schermi stretti).
  compact: boolean | null = null;
  private onToken?: (token: string | null) => void;

  async show(
    _element: HTMLElement,
    _siteKey: string,
    onToken: (token: string | null) => void,
    compact = false,
  ) {
    this.compact = compact;
    this.onToken = onToken;
    onToken('token-prova');
    return 'riquadro-1';
  }

  // Come Cloudflare: dopo il reset il controllo riparte e da' un token nuovo.
  async reset() {
    this.resetCount++;
    this.onToken?.(`token-prova-${this.resetCount + 1}`);
  }

  async remove() {
    this.removeCount++;
  }
}
