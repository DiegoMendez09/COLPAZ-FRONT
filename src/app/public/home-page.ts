import { Component, computed, inject, signal } from '@angular/core';
import { DatePipe } from '@angular/common';
import { RouterLink } from '@angular/router';
import { HttpClient } from '@angular/common/http';
import { injectQuery } from '@tanstack/angular-query';
import { lastValueFrom } from 'rxjs';
import { BannerItem, CalendarEntry, PublicHome } from '../core/models';
import { InteractiveCalendar } from '../shared/interactive-calendar';

@Component({
  selector: 'app-home-page',
  imports: [RouterLink, DatePipe, InteractiveCalendar],
  template: `
    <section class="banner-carousel" aria-roledescription="carrusel" aria-label="Banners de inicio">
      @if (currentBanner(); as banner) {
        <article class="banner-slide" [style.background-image]="'url(' + banner.imageUrl + ')'">
          <div class="banner-copy">
            <p class="eyebrow">Portal institucional</p>
            <h1>{{ banner.title }}</h1>
            <p>{{ banner.summary }}</p>
            <a class="btn btn-gold" [routerLink]="banner.linkUrl">{{ banner.callToAction }}</a>
          </div>
        </article>
        <div class="hero-controls">
          <button type="button" (click)="previous()" aria-label="Anterior">
            <i class="fa-solid fa-chevron-left" aria-hidden="true"></i>
          </button>
          <button type="button" (click)="next()" aria-label="Siguiente">
            <i class="fa-solid fa-chevron-right" aria-hidden="true"></i>
          </button>
        </div>
      }
    </section>
    <div class="hero-dots">
      @for (banner of banners(); track banner.id; let index = $index) {
        <button
          type="button"
          [class.active]="index === slideIndex()"
          [attr.aria-label]="'Ir al banner ' + (index + 1)"
          (click)="slideIndex.set(index)"
        ></button>
      }
    </div>

    <div class="page-wrap">
      <div class="section-title">
        <h2>Espacios para aprender y crecer</h2>
        <hr />
      </div>
      <div class="grid-3">
        <article class="dest-card">
          <div class="dest-visual"><i class="fa-solid fa-child-reaching" aria-hidden="true"></i></div>
          <div class="dest-body">
            <h3>Primaria</h3>
            <p>Formación inicial con acompañamiento cercano a estudiantes y familias.</p>
            <a routerLink="/institucion/nosotros">Ver más</a>
          </div>
        </article>
        <article class="dest-card">
          <div class="dest-visual"><i class="fa-solid fa-user-graduate" aria-hidden="true"></i></div>
          <div class="dest-body">
            <h3>Bachillerato</h3>
            <p>Cursos, horarios y vida académica de los grupos de secundaria.</p>
            <a routerLink="/login">Ver más</a>
          </div>
        </article>
        <article class="dest-card">
          <div class="dest-visual"><i class="fa-solid fa-handshake" aria-hidden="true"></i></div>
          <div class="dest-body">
            <h3>Convivencia</h3>
            <p>Rutas de atención para situaciones Tipo I, Tipo II y Tipo III.</p>
            <a routerLink="/convivencia">Ver más</a>
          </div>
        </article>
      </div>

      <section class="cta-band">
        <h2>Ingrese al campus virtual</h2>
        <p>Consulte cursos, horarios y servicios según su rol institucional.</p>
        <a routerLink="/login" class="btn btn-gold">Iniciar sesión</a>
      </section>

      @if (homeQuery.isPending()) {
        <p>Cargando el portal...</p>
      } @else if (homeQuery.isError()) {
        <p class="alert">No fue posible cargar el portal público.</p>
      } @else if (homeQuery.data(); as data) {
        <div class="section-title">
          <h2>Noticias</h2>
          <hr />
        </div>
        <div class="grid-2">
          @for (item of data.news; track item.id) {
            <article class="card news-card">
              <h3><a [routerLink]="['/noticias', item.slug]">{{ item.title }}</a></h3>
              <p>{{ item.summary }}</p>
              <small>{{ item.publishedAtUtc | date: 'mediumDate' }}</small>
            </article>
          } @empty {
            <p>No hay noticias publicadas.</p>
          }
        </div>

        <div class="section-title">
          <h2>Calendario de eventos</h2>
          <hr />
          <p class="lead">Toque un día para ver los eventos que la institución va publicando.</p>
        </div>
        <app-interactive-calendar
          [entries]="eventEntries()"
          caption="Calendario de eventos institucionales"
          emptyText="Sin eventos"
          openLabel="Ver eventos"
          [detailSide]="true"
        />
      }
    </div>
  `,
})
export class HomePage {
  private readonly http = inject(HttpClient);
  readonly slideIndex = signal(0);
  readonly homeQuery = injectQuery(() => ({
    queryKey: ['public-home'],
    queryFn: () => lastValueFrom(this.http.get<PublicHome>('/api/public/home')),
  }));
  readonly banners = computed<BannerItem[]>(() => this.homeQuery.data()?.banners ?? []);
  readonly eventEntries = computed<CalendarEntry[]>(() =>
    (this.homeQuery.data()?.events ?? []).map((event) => ({
      id: event.id,
      title: event.title,
      detail: `${event.location}. ${event.description}`,
      when: event.startsAtUtc,
      href: '/eventos',
    })),
  );
  readonly currentBanner = computed(() => {
    const items = this.banners();
    if (items.length === 0) {
      return null;
    }
    return items[this.slideIndex() % items.length];
  });

  next(): void {
    const total = this.banners().length;
    if (total === 0) {
      return;
    }
    this.slideIndex.update((value) => (value + 1) % total);
  }

  previous(): void {
    const total = this.banners().length;
    if (total === 0) {
      return;
    }
    this.slideIndex.update((value) => (value - 1 + total) % total);
  }
}
