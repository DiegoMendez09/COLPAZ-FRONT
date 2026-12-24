import { Component, inject } from '@angular/core';
import { DatePipe } from '@angular/common';
import { ActivatedRoute, RouterLink } from '@angular/router';
import { HttpClient } from '@angular/common/http';
import { injectQuery } from '@tanstack/angular-query';
import { lastValueFrom } from 'rxjs';
import { NewsDetail } from '../core/models';

@Component({
  selector: 'app-news-detail-page',
  imports: [DatePipe, RouterLink],
  template: `
    <div class="page-wrap">
      <p><a routerLink="/noticias"><i class="fa-solid fa-arrow-left" aria-hidden="true"></i> Volver a noticias</a></p>
      @if (articleQuery.isPending()) {
        <p>Cargando noticia...</p>
      } @else if (articleQuery.isError()) {
        <p class="alert">La noticia no está disponible.</p>
      } @else if (articleQuery.data(); as item) {
        <article class="card">
          <p class="eyebrow">Noticia</p>
          <h1>{{ item.title }}</h1>
          <p class="muted">{{ item.publishedAtUtc | date: 'medium' }}</p>
          <p>{{ item.body }}</p>
        </article>
      }
    </div>
  `,
})
export class NewsDetailPage {
  private readonly http = inject(HttpClient);
  private readonly route = inject(ActivatedRoute);
  private readonly slug = this.route.snapshot.paramMap.get('slug') ?? '';
  readonly articleQuery = injectQuery(() => ({
    queryKey: ['public-news', this.slug],
    queryFn: () => lastValueFrom(this.http.get<NewsDetail>(`/api/public/news/${this.slug}`)),
  }));
}
