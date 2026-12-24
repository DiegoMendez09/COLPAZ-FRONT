import { Component, OnInit, computed, inject } from '@angular/core';
import { RouterLink, RouterLinkActive, RouterOutlet } from '@angular/router';
import { AuthService } from '../core/auth.service';
import { AlertService } from '../core/alert.service';
import { MenuDismiss } from '../core/menu-dismiss';
import { UiStore } from '../core/ui.store';
import { A11yMenu } from '../shared/a11y-menu';

@Component({
  selector: 'app-campus-layout',
  imports: [RouterOutlet, RouterLink, RouterLinkActive, A11yMenu],
  template: `
    <a class="skip-link" href="#contenido">Saltar al contenido</a>
    <div class="moodle-shell">
      <header class="moodle-top">
        <button
          type="button"
          class="menu-toggle moodle-toggle"
          [attr.aria-expanded]="ui.campusMenuOpen()"
          aria-controls="menu-campus"
          (click)="ui.toggleCampusMenu()"
        >
          <i class="fa-solid fa-bars" aria-hidden="true"></i>
          Menú
        </button>
        <a routerLink="/campus" class="moodle-brand">
          <img src="logo-nsp.png" alt="Escudo institucional" />
          <span class="moodle-brand-text">
            <strong>Campus virtual</strong>
            <small>{{ auth.currentUser()?.campusName || 'Nuestra Señora de la Paz' }}</small>
          </span>
        </a>
        <details class="user-menu">
          <summary class="account-chip">
            <span class="account-avatar" aria-hidden="true"><i class="fa-solid fa-user"></i></span>
            <span class="account-text">
              <strong>{{ auth.currentUser()?.displayName }}</strong>
              <small>{{ auth.currentUser()?.role }}</small>
            </span>
          </summary>
          <div class="user-menu-panel">
            <p>{{ auth.currentUser()?.displayName }}</p>
            <p>{{ auth.currentUser()?.role }}</p>
            <a routerLink="/">Portal institucional</a>
            <button type="button" (click)="logout()">Cerrar sesión</button>
          </div>
        </details>
      </header>
      <div class="moodle-body">
        <nav id="menu-campus" class="campus-nav moodle-nav" [class.open]="ui.campusMenuOpen()" aria-label="Campus virtual">
          <a routerLink="/campus" routerLinkActive="active" [routerLinkActiveOptions]="{ exact: true }" (click)="ui.closeMenus()">
            <i class="fa-solid fa-gauge" aria-hidden="true"></i> Área personal
          </a>
          <a routerLink="/campus/courses" routerLinkActive="active" (click)="ui.closeMenus()">
            <i class="fa-solid fa-book" aria-hidden="true"></i> Mis cursos
          </a>
          <a routerLink="/campus/schedule" routerLinkActive="active" (click)="ui.closeMenus()">
            <i class="fa-solid fa-calendar-days" aria-hidden="true"></i> Horario
          </a>
          <a routerLink="/campus/calendar" routerLinkActive="active" (click)="ui.closeMenus()">
            <i class="fa-solid fa-calendar-check" aria-hidden="true"></i> Calendario
          </a>
          @if (canSeeSena()) {
            <a routerLink="/campus/sena" routerLinkActive="active" (click)="ui.closeMenus()">
              <i class="fa-solid fa-bolt" aria-hidden="true"></i> Convenio SENA
            </a>
          }
        </nav>
        <main id="contenido" class="moodle-main" tabindex="-1">
          <router-outlet />
        </main>
      </div>
      <app-a11y-menu />
    </div>
  `,
})
export class CampusLayout implements OnInit {
  readonly auth = inject(AuthService);
  readonly ui = inject(UiStore);
  readonly canSeeSena = computed(() => {
    const user = this.auth.currentUser();
    if (user?.campusIsPrimary) {
      return false;
    }
    return user?.role === 'Estudiante' || user?.teachingLevel === 'Secundaria';
  });
  private readonly menus = inject(MenuDismiss);
  private readonly alerts = inject(AlertService);

  ngOnInit(): void {
    this.ui.applyPreferences();
    this.menus.start();
  }

  async logout(): Promise<void> {
    const confirmed = await this.alerts.confirmLogout();
    if (confirmed) {
      await this.auth.logout();
    }
  }
}
