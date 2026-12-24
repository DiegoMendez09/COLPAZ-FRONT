import { Component, inject } from '@angular/core';
import { HttpClient } from '@angular/common/http';
import { injectQuery } from '@tanstack/angular-query';
import { lastValueFrom } from 'rxjs';
import { PublicHome } from '../core/models';

@Component({
  selector: 'app-social-page',
  template: `
    <div class="page-wrap">
      <div class="section-title">
        <h1>Redes sociales</h1>
        <hr />
        <p class="lead">Canales oficiales de la institución.</p>
      </div>
      <ul class="stack">
        @for (link of homeQuery.data()?.socialLinks ?? []; track link.id) {
          <li class="card">
            <a [href]="link.url" target="_blank" rel="noreferrer">
              <i class="fa-solid fa-arrow-up-right-from-square" aria-hidden="true"></i>
              {{ link.network }}
            </a>
          </li>
        } @empty {
          <li>No hay redes publicadas.</li>
        }
      </ul>
    </div>
  `,
})
export class SocialPage {
  private readonly http = inject(HttpClient);
  readonly homeQuery = injectQuery(() => ({
    queryKey: ['public-home'],
    queryFn: () => lastValueFrom(this.http.get<PublicHome>('/api/public/home')),
  }));
}
