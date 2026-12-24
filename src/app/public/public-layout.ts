import { Component, OnInit, inject } from '@angular/core';
import { FormsModule } from '@angular/forms';
import { Router, RouterLink, RouterLinkActive, RouterOutlet } from '@angular/router';
import { UiStore } from '../core/ui.store';
import { MenuDismiss } from '../core/menu-dismiss';
import { SiteFooter } from '../shared/site-footer';
import { A11yMenu } from '../shared/a11y-menu';

@Component({
  selector: 'app-public-layout',
  imports: [RouterOutlet, RouterLink, RouterLinkActive, FormsModule, SiteFooter, A11yMenu],
  template: `
    <a class="skip-link" href="#contenido">Saltar al contenido</a>
    <div class="public-shell">
      <div class="topbar">
        <div class="topbar-inner">
          <span>Institución Educativa Técnica · Educación con calidad humana</span>
          <a routerLink="/login">Campus virtual</a>
        </div>
      </div>
      <header class="site-header">
        <div class="header-inner">
          <a routerLink="/" class="brand">
            <img src="logo-nsp.png" alt="Escudo de la Institución Educativa Técnica Nuestra Señora de la Paz" />
            <div>
              <strong>Institución Educativa Técnica</strong>
              <span>Nuestra Señora de la Paz</span>
            </div>
          </a>
          <div class="header-actions">
            <a routerLink="/login" class="btn">
              <i class="fa-solid fa-right-to-bracket" aria-hidden="true"></i>
              Iniciar sesión
            </a>
            <a routerLink="/institucion/nosotros" class="btn btn-secondary">
              <i class="fa-solid fa-school" aria-hidden="true"></i>
              La institución
            </a>
            <form class="search-box" (ngSubmit)="search()">
              <label class="sr-only" for="busqueda-portal">Buscar noticias</label>
              <input
                id="busqueda-portal"
                name="q"
                [(ngModel)]="query"
                placeholder="Buscar noticias, eventos..."
              />
              <button type="submit" class="search-submit" aria-label="Buscar">
                <i class="fa-solid fa-magnifying-glass" aria-hidden="true"></i>
              </button>
            </form>
          </div>
        </div>
      </header>
      <div class="site-nav">
        <button
          type="button"
          class="menu-toggle"
          [attr.aria-expanded]="ui.publicMenuOpen()"
          aria-controls="menu-publico"
          (click)="ui.togglePublicMenu()"
        >
          <i class="fa-solid fa-bars" aria-hidden="true"></i>
          Menú
        </button>
        <nav id="menu-publico" class="nav-inner" [class.open]="ui.publicMenuOpen()" aria-label="Principal">
          <a routerLink="/" routerLinkActive="active" [routerLinkActiveOptions]="{ exact: true }" (click)="ui.closeMenus()">Inicio</a>
          <a routerLink="/noticias" routerLinkActive="active" (click)="ui.closeMenus()">Noticias</a>
          <a routerLink="/eventos" routerLinkActive="active" (click)="ui.closeMenus()">Eventos</a>
          <a routerLink="/institucion/nosotros" routerLinkActive="active" (click)="ui.closeMenus()">Institución</a>
          <a routerLink="/institucion/sedes" routerLinkActive="active" (click)="ui.closeMenus()">Sedes</a>
          <a routerLink="/convivencia" routerLinkActive="active" (click)="ui.closeMenus()">Convivencia</a>
          <a routerLink="/redes" routerLinkActive="active" (click)="ui.closeMenus()">Redes</a>
          <a routerLink="/login" (click)="ui.closeMenus()">Ingresar</a>
        </nav>
      </div>
      <main id="contenido" class="public-main" tabindex="-1">
        <router-outlet />
      </main>
      <app-site-footer />
    </div>
    <app-a11y-menu />
  `,
})
export class PublicLayout implements OnInit {
  private readonly router = inject(Router);
  readonly ui = inject(UiStore);
  private readonly menus = inject(MenuDismiss);
  query = '';

  ngOnInit(): void {
    this.ui.applyPreferences();
    this.menus.start();
  }

  search(): void {
    const value = this.query.trim();
    void this.router.navigate(['/noticias'], { queryParams: value ? { q: value } : {} });
  }
}
