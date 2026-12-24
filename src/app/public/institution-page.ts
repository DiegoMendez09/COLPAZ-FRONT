import { Component, inject } from '@angular/core';
import { ActivatedRoute } from '@angular/router';
import { HttpClient } from '@angular/common/http';
import { injectQuery } from '@tanstack/angular-query';
import { lastValueFrom } from 'rxjs';
import { InstitutionalPage } from '../core/models';

@Component({
  selector: 'app-institution-page',
  template: `
    <div class="page-wrap">
      @if (pageQuery.isPending()) {
        <p>Cargando página institucional...</p>
      } @else if (pageQuery.data(); as item) {
        <article class="card">
          <p class="eyebrow">Institución</p>
          <h1>{{ item.title }}</h1>
          <p>{{ item.body }}</p>
        </article>
      } @else {
        <p class="alert">No fue posible cargar la página institucional.</p>
      }
    </div>
  `,
})
export class InstitutionPage {
  private readonly http = inject(HttpClient);
  private readonly route = inject(ActivatedRoute);
  private readonly slug = this.route.snapshot.paramMap.get('slug') ?? 'nosotros';
  readonly pageQuery = injectQuery(() => ({
    queryKey: ['public-page', this.slug],
    queryFn: () => lastValueFrom(this.http.get<InstitutionalPage>(`/api/public/pages/${this.slug}`)),
  }));
}
