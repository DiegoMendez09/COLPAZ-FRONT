import { Component, inject } from '@angular/core';
import { RouterLink } from '@angular/router';
import { HttpClient } from '@angular/common/http';
import { injectQuery } from '@tanstack/angular-query';
import { lastValueFrom } from 'rxjs';
import { InstitutionProfile, PublicHome } from '../core/models';

@Component({
  selector: 'app-site-footer',
  imports: [RouterLink],
  template: `
    <footer class="site-footer">
      <div class="footer-icons" aria-hidden="true">
        <span class="footer-icon tone-gold"><i class="fa-solid fa-book-open"></i></span>
        <span class="footer-icon tone-navy"><i class="fa-solid fa-school"></i></span>
        <span class="footer-icon tone-green"><i class="fa-solid fa-seedling"></i></span>
        <span class="footer-icon tone-blue"><i class="fa-solid fa-users"></i></span>
        <span class="footer-icon tone-gold"><i class="fa-solid fa-graduation-cap"></i></span>
        <span class="footer-icon tone-navy"><i class="fa-solid fa-flask"></i></span>
        <span class="footer-icon tone-green"><i class="fa-solid fa-heart"></i></span>
        <span class="footer-icon tone-blue"><i class="fa-solid fa-calendar-days"></i></span>
        <span class="footer-icon tone-gold"><i class="fa-solid fa-chalkboard-user"></i></span>
        <span class="footer-icon tone-navy"><i class="fa-solid fa-futbol"></i></span>
      </div>

      <div class="footer-card">
        <div class="footer-card-head">
          <h2>Institución Educativa Técnica Nuestra Señora de la Paz</h2>
          <img src="logo-nsp.png" alt="Escudo institucional" />
        </div>
        <p class="footer-address">{{ institutionQuery.data()?.address ?? 'Calle 11 # 6-40, Quípama, Boyacá' }}</p>
        <ul class="footer-contact">
          <li>Correo: {{ institutionQuery.data()?.email ?? 'quipamacoltecpaz@sedboyaca.gov.co' }}</li>
          <li>Teléfonos: {{ institutionQuery.data()?.phones ?? '3108004104, 3204656829' }}</li>
          <li>Campus virtual para estudiantes, docentes y familias.</li>
        </ul>
        <div class="footer-social">
          @for (link of homeQuery.data()?.socialLinks ?? []; track link.id) {
            <a [href]="link.url" target="_blank" rel="noreferrer">
              <i [class]="socialIcon(link.network)" aria-hidden="true"></i>
              {{ link.network }}
            </a>
          }
        </div>
        <nav class="footer-legal" aria-label="Enlaces del pie de página">
          <a routerLink="/institucion/nosotros">Institución</a>
          <span>|</span>
          <a routerLink="/institucion/sedes">Sedes</a>
          <span>|</span>
          <a routerLink="/convivencia">Convivencia</a>
          <span>|</span>
          <a routerLink="/institucion/contacto">Contacto</a>
        </nav>
      </div>

      <div class="footer-bottom">
        <p>© {{ year }} Institución Educativa Técnica Nuestra Señora de la Paz</p>
      </div>
    </footer>
  `,
})
export class SiteFooter {
  private readonly http = inject(HttpClient);
  readonly year = new Date().getFullYear();
  readonly homeQuery = injectQuery(() => ({
    queryKey: ['public-home'],
    queryFn: () => lastValueFrom(this.http.get<PublicHome>('/api/public/home')),
  }));
  readonly institutionQuery = injectQuery(() => ({
    queryKey: ['public-institution'],
    queryFn: () => lastValueFrom(this.http.get<InstitutionProfile>('/api/public/institution')),
  }));

  socialIcon(network: string): string {
    const value = network.toLowerCase();
    if (value.includes('face')) {
      return 'fa-brands fa-facebook-f';
    }
    if (value.includes('insta')) {
      return 'fa-brands fa-instagram';
    }
    if (value.includes('you')) {
      return 'fa-brands fa-youtube';
    }
    return 'fa-solid fa-share-nodes';
  }
}
