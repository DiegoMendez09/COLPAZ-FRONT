import { Component, computed, inject } from '@angular/core';
import { DatePipe } from '@angular/common';
import { ActivatedRoute, RouterLink } from '@angular/router';
import { HttpClient } from '@angular/common/http';
import { injectQuery } from '@tanstack/angular-query';
import { toSignal } from '@angular/core/rxjs-interop';
import { lastValueFrom } from 'rxjs';
import { NewsListItem } from '../core/models';

@Component({
  selector: 'app-news-list-page',
  imports: [RouterLink, DatePipe],
  template: `
    <div class="page-wrap">
      <div class="section-title">
        <h1>Noticias</h1>
        <hr />
        <p class="lead">Comunicados y actividades de la institución.</p>
      </div>
      @if (newsQuery.isPending()) {
        <p>Cargando noticias...</p>
      } @else {
        <div class="grid-2">
          @for (item of filteredNews(); track item.id) {
            <article class="card">
              <h2><a [routerLink]="['/noticias', item.slug]">{{ item.title }}</a></h2>
              <p>{{ item.summary }}</p>
              <small>{{ item.publishedAtUtc | date: 'mediumDate' }}</small>
            </article>
          } @empty {
            <p>No hay noticias publicadas.</p>
          }
        </div>
      }
    </div>
  `,
})
export class NewsListPage {
  private readonly http = inject(HttpClient);
  private readonly route = inject(ActivatedRoute);
  private readonly queryParams = toSignal(this.route.queryParamMap, { initialValue: this.route.snapshot.queryParamMap });
  readonly newsQuery = injectQuery(() => ({
    queryKey: ['public-news'],
    queryFn: () => lastValueFrom(this.http.get<NewsListItem[]>('/api/public/news')),
  }));
  readonly filteredNews = computed(() => {
    const query = (this.queryParams().get('q') ?? '').trim().toLowerCase();
    const items = this.newsQuery.data() ?? [];
    if (!query) {
      return items;
    }
    return items.filter((item) => `${item.title} ${item.summary}`.toLowerCase().includes(query));
  });
}
