import { Injectable, signal } from '@angular/core';

@Injectable({ providedIn: 'root' })
export class UiStore {
  readonly publicMenuOpen = signal(false);
  readonly adminMenuOpen = signal(false);
  readonly campusMenuOpen = signal(false);
  readonly a11yMenuOpen = signal(false);
  readonly fontScale = signal(1);
  readonly highContrast = signal(false);

  togglePublicMenu(): void {
    this.publicMenuOpen.update((open) => !open);
  }

  toggleAdminMenu(): void {
    this.adminMenuOpen.update((open) => !open);
  }

  toggleCampusMenu(): void {
    this.campusMenuOpen.update((open) => !open);
  }

  toggleA11yMenu(): void {
    this.a11yMenuOpen.update((open) => !open);
  }

  closeA11yMenu(): void {
    this.a11yMenuOpen.set(false);
  }

  closeMenus(): void {
    this.publicMenuOpen.set(false);
    this.adminMenuOpen.set(false);
    this.campusMenuOpen.set(false);
  }

  increaseFont(): void {
    this.fontScale.update((value) => Math.min(1.3, Number((value + 0.1).toFixed(1))));
    this.applyPreferences();
  }

  decreaseFont(): void {
    this.fontScale.update((value) => Math.max(0.9, Number((value - 0.1).toFixed(1))));
    this.applyPreferences();
  }

  toggleContrast(): void {
    this.highContrast.update((value) => !value);
    this.applyPreferences();
  }

  resetPreferences(): void {
    this.fontScale.set(1);
    this.highContrast.set(false);
    this.applyPreferences();
  }

  applyPreferences(): void {
    document.documentElement.style.fontSize = `${this.fontScale() * 100}%`;
    document.body.classList.toggle('high-contrast', this.highContrast());
  }
}
