import { Component, computed, input } from '@angular/core';
import { WaitingPhase, WAITING_MESSAGES } from '../../services/waiting';

// Rotella con il messaggio di attesa, uguale in tutte le pagine.
// text: cosa sta facendo (es. "Carico i soci…"), mostrato nei primi secondi; se manca, nei primi
// secondi non compare niente (il pulsante dice gia' "Salvo…").
@Component({
  selector: 'app-waiting',
  styles: ':host { display: block; }',
  template: `
    @if (message(); as m) {
      <div class="loading" role="status">
        <span class="spinner" aria-hidden="true"></span>
        <span>{{ m }}</span>
      </div>
    }
  `,
})
export class WaitingComponent {
  readonly phase = input.required<WaitingPhase>();
  readonly text = input<string>();

  protected readonly message = computed(() => {
    const phase = this.phase();
    return phase === 'short' ? this.text() : WAITING_MESSAGES[phase];
  });
}
