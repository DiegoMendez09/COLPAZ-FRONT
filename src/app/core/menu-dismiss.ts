import { Injectable, inject } from '@angular/core';
import { UiStore } from './ui.store';

@Injectable({ providedIn: 'root' })
export class MenuDismiss {
  private readonly ui = inject(UiStore);
  private started = false;

  start(): void {
    if (this.started || typeof document === 'undefined') {
      return;
    }

    this.started = true;
    document.addEventListener('click', (event) => this.onDocumentClick(event), true);
    document.addEventListener('keydown', (event) => {
      if (event.key === 'Escape') {
        this.closeAll();
      }
    });
  }

  closeAll(): void {
    this.ui.closeMenus();
    this.ui.closeA11yMenu();
    document.querySelectorAll('details[open]').forEach((item) => {
      (item as HTMLDetailsElement).open = false;
    });
  }

  private onDocumentClick(event: Event): void {
    const target = event.target as HTMLElement | null;
    if (!target) {
      return;
    }

    if (!target.closest('.a11y-tools')) {
      this.ui.closeA11yMenu();
    }

    if (!target.closest('.site-nav') && !target.closest('.admin-menubar') && !target.closest('.campus-nav')) {
      this.ui.closeMenus();
    }

    document.querySelectorAll('details[open]').forEach((item) => {
      if (!item.contains(target)) {
        (item as HTMLDetailsElement).open = false;
      }
    });

    const option = target.closest('a, button.menu-option');
    if (option && (option.closest('nav') || option.closest('details'))) {
      this.ui.closeMenus();
      const details = option.closest('details');
      if (details) {
        details.open = false;
      }
    }
  }
}
