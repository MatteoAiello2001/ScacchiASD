// Per i test, al posto del vero riquadro di Cloudflare: da' subito un token e conta i "ricomincia".
// Si usa con { provide: AntiRobotService, useValue: new AntiRobotFinto() }.
export class AntiRobotFinto {
  ricominciato = 0;
  private onToken?: (token: string | null) => void;

  async mostra(_elemento: HTMLElement, _chiave: string, onToken: (token: string | null) => void) {
    this.onToken = onToken;
    onToken('token-prova');
    return 'riquadro-1';
  }

  // Come Cloudflare: dopo il "ricomincia" il controllo riparte e da' un token nuovo.
  async ricomincia() {
    this.ricominciato++;
    this.onToken?.(`token-prova-${this.ricominciato + 1}`);
  }

  async togli() {}
}
