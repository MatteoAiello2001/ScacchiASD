import { Component, computed, input } from '@angular/core';
import { FaseAttesa, MESSAGGI_ATTESA } from '../../services/attesa';

// Rotella con il messaggio di attesa, uguale in tutte le pagine.
// testo: cosa sta facendo (es. "Carico i soci…"), mostrato nei primi secondi; se manca, nei primi
// secondi non compare niente (il pulsante dice gia' "Salvo…").
@Component({
  selector: 'app-attesa',
  styles: ':host { display: block; }',
  template: `
    @if (messaggio(); as m) {
      <div class="caricamento" role="status">
        <span class="rotella" aria-hidden="true"></span>
        <span>{{ m }}</span>
      </div>
    }
  `,
})
export class AttesaComponent {
  readonly fase = input.required<FaseAttesa>();
  readonly testo = input<string>();

  protected readonly messaggio = computed(() => {
    const fase = this.fase();
    return fase === 'breve' ? this.testo() : MESSAGGI_ATTESA[fase];
  });
}
