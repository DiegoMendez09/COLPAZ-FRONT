import { Component, OnInit, computed, inject } from '@angular/core';
import { FormsModule } from '@angular/forms';
import { Router, RouterLink, RouterLinkActive, RouterOutlet } from '@angular/router';
import { AuthService } from '../core/auth.service';
import { AlertService } from '../core/alert.service';
import { CampusScopeStore } from '../core/campus-scope.store';
import { MenuDismiss } from '../core/menu-dismiss';
import { UiStore } from '../core/ui.store';
import { SiteFooter } from '../shared/site-footer';
import { A11yMenu } from '../shared/a11y-menu';

@Component({
  selector: 'app-admin-layout',
  imports: [RouterOutlet, RouterLink, RouterLinkActive, FormsModule, SiteFooter, A11yMenu],
  template: `
    <a class="skip-link" href="#contenido">Saltar al contenido</a>
    <div class="admin-shell cms-admin">
      <div class="admin-topbar">
        <div class="admin-topbar-inner">
          <span class="admin-context">Administración institucional</span>
          <div class="admin-topbar-user">
            @if (scope.canSeeAll()) {
              <label class="top-campus">
                <span>Sede</span>
                <select [ngModel]="scope.selectedCampusId()" (ngModelChange)="scope.select($event)">
                  <option value="all">Todas las sedes</option>
                  <option value="general">Tesorería general</option>
                  @for (campus of scope.campuses(); track campus.id) {
                    <option [value]="campus.id">{{ campus.name }}</option>
                  }
                </select>
              </label>
            }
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
                <a routerLink="/">Volver al portal</a>
                <button type="button" (click)="logout()">Cerrar sesión</button>
              </div>
            </details>
          </div>
        </div>
      </div>
      <header class="admin-brandbar">
        <div class="admin-brandbar-inner">
          <a routerLink="/admin" class="brand">
            <img src="logo-nsp.png" alt="Logo institucional" />
            <div>
              <strong>Nuestra Señora de la Paz</strong>
              <span>Administración por sedes</span>
              <small>Institución Educativa Técnica</small>
            </div>
          </a>
        </div>
      </header>
      <div class="admin-menubar">
        <button
          type="button"
          class="menu-toggle admin-menu-toggle"
          [attr.aria-expanded]="ui.adminMenuOpen()"
          aria-controls="menu-admin"
          (click)="ui.toggleAdminMenu()"
        >
          <i class="fa-solid fa-bars" aria-hidden="true"></i>
          Menú
        </button>
        <nav id="menu-admin" class="admin-nav cms-nav" [class.open]="ui.adminMenuOpen()" aria-label="Administración">
          <a routerLink="/admin" routerLinkActive="active" [routerLinkActiveOptions]="{ exact: true }" (click)="ui.closeMenus()">
            <i class="fa-solid fa-house" aria-hidden="true"></i> Inicio
          </a>
          @if (canSeeCms()) {
            <details class="nav-drop">
              <summary><i class="fa-solid fa-images" aria-hidden="true"></i> Contenidos</summary>
              <div>
                <a routerLink="/admin/cms/banners" routerLinkActive="active" (click)="ui.closeMenus()">Banners</a>
                <a routerLink="/admin/cms/news" routerLinkActive="active" (click)="ui.closeMenus()">Noticias</a>
                <a routerLink="/admin/cms/events" routerLinkActive="active" (click)="ui.closeMenus()">Eventos</a>
              </div>
            </details>
          }
          @if (canSeeAcademic()) {
            <details class="nav-drop">
              <summary><i class="fa-solid fa-book-open" aria-hidden="true"></i> Académico</summary>
              <div>
                <a routerLink="/admin/academic" routerLinkActive="active" [routerLinkActiveOptions]="{ exact: true }" (click)="ui.closeMenus()">Área académica</a>
                <a routerLink="/admin/academic/levels" routerLinkActive="active" (click)="ui.closeMenus()">Niveles</a>
                <a routerLink="/admin/academic/grades" routerLinkActive="active" (click)="ui.closeMenus()">Grados</a>
                <a routerLink="/admin/academic/groups" routerLinkActive="active" (click)="ui.closeMenus()">Grupos</a>
                <a routerLink="/admin/academic/subjects" routerLinkActive="active" (click)="ui.closeMenus()">Asignaturas</a>
                <a routerLink="/admin/academic/assignments" routerLinkActive="active" (click)="ui.closeMenus()">Asignaciones docentes</a>
                <a routerLink="/admin/academic/enrollments" routerLinkActive="active" (click)="ui.closeMenus()">Matrículas</a>
                <a routerLink="/admin/academic/courses" routerLinkActive="active" (click)="ui.closeMenus()">Cursos</a>
                <a routerLink="/admin/schedule" routerLinkActive="active" (click)="ui.closeMenus()">Horario</a>
                <a routerLink="/admin/sena" routerLinkActive="active" (click)="ui.closeMenus()">Convenio SENA</a>
              </div>
            </details>
          }
          @if (canSeeCms()) {
            <a routerLink="/admin/publications" routerLinkActive="active" (click)="ui.closeMenus()">
              <i class="fa-solid fa-inbox" aria-hidden="true"></i> Solicitudes
            </a>
          }
          @if (canSeeTreasury()) {
            <a routerLink="/admin/treasury" routerLinkActive="active" (click)="ui.closeMenus()">
              <i class="fa-solid fa-coins" aria-hidden="true"></i> Tesorería
            </a>
          }
          @if (canSeeCounseling()) {
            <a routerLink="/admin/counseling" routerLinkActive="active" (click)="ui.closeMenus()">
              <i class="fa-solid fa-comments" aria-hidden="true"></i> Psicoorientación
            </a>
            <a routerLink="/admin/coexistence" routerLinkActive="active" (click)="ui.closeMenus()">
              <i class="fa-solid fa-handshake" aria-hidden="true"></i> Convivencia
            </a>
          }
          @if (canSeeUsers()) {
            <a routerLink="/admin/campuses" routerLinkActive="active" (click)="ui.closeMenus()">
              <i class="fa-solid fa-school" aria-hidden="true"></i> Sedes
            </a>
            <a routerLink="/admin/users" routerLinkActive="active" (click)="ui.closeMenus()">
              <i class="fa-solid fa-user-gear" aria-hidden="true"></i> Usuarios
            </a>
          }
        </nav>
      </div>
      <main id="contenido" class="admin-main" tabindex="-1">
        <router-outlet />
      </main>
      <app-site-footer />
      <app-a11y-menu />
    </div>
  `,
})
export class AdminLayout implements OnInit {
  readonly auth = inject(AuthService);
  readonly ui = inject(UiStore);
  readonly scope = inject(CampusScopeStore);
  private readonly alerts = inject(AlertService);
  private readonly menus = inject(MenuDismiss);
  private readonly router = inject(Router);
  readonly canSeeAcademic = computed(() => this.auth.hasAnyRole(['Coordinador', 'Rector']));
  readonly canSeeTreasury = computed(() => this.auth.hasAnyRole(['Coordinador', 'Rector', 'Tesorero']));
  readonly canSeeCounseling = computed(() => this.auth.hasAnyRole(['Coordinador', 'Rector', 'Psicoorientadora']));
  readonly canSeeUsers = computed(() => this.auth.hasAnyRole(['Coordinador', 'Rector']));
  readonly canSeeCms = computed(() => this.auth.hasAnyRole(['Coordinador', 'Rector']));

  ngOnInit(): void {
    this.ui.applyPreferences();
    this.menus.start();
    if (this.canSeeUsers() || this.auth.hasAnyRole(['Tesorero'])) {
      void this.scope.loadCampuses();
    }
    const role = this.auth.currentUser()?.role;
    if (role === 'Profesor' || role === 'Estudiante') {
      void this.router.navigateByUrl(this.auth.homeForRole(role));
    }
  }

  async logout(): Promise<void> {
    const confirmed = await this.alerts.confirmLogout();
    if (confirmed) {
      await this.auth.logout();
    }
  }
}
