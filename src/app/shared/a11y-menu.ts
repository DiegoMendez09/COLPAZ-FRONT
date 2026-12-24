import { Component, inject, signal } from '@angular/core';
import { UiStore } from '../core/ui.store';

@Component({
  selector: 'app-a11y-menu',
  template: `
    <div class="a11y-tools">
      <button
        type="button"
        class="a11y-toggle"
        [attr.aria-expanded]="open()"
        aria-controls="menu-accesibilidad"
        (click)="open.update((value) => !value)"
      >
        <i class="fa-solid fa-universal-access" aria-hidden="true"></i>
        <span class="sr-only">Abrir menú de accesibilidad</span>
      </button>
      @if (open()) {
        <div id="menu-accesibilidad" class="a11y-panel" role="dialog" aria-label="Accesibilidad">
          <strong>Accesibilidad</strong>
          <button type="button" (click)="ui.increaseFont()">Aumentar letra</button>
          <button type="button" (click)="ui.decreaseFont()">Reducir letra</button>
          <button type="button" (click)="ui.toggleContrast()">
            {{ ui.highContrast() ? 'Contraste normal' : 'Alto contraste' }}
          </button>
          <button type="button" class="a11y-reset" (click)="ui.resetPreferences()">Restablecer</button>
        </div>
      }
    </div>
  `,
})
export class A11yMenu {
  readonly ui = inject(UiStore);
  readonly open = signal(false);
}
