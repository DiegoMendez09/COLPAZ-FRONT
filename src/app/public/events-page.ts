import { Component, inject } from '@angular/core';
import { DatePipe } from '@angular/common';
import { HttpClient } from '@angular/common/http';
import { injectQuery } from '@tanstack/angular-query';
import { lastValueFrom } from 'rxjs';
import { CalendarEntry, SchoolEvent } from '../core/models';
import { InteractiveCalendar } from '../shared/interactive-calendar';

@Component({
  selector: 'app-events-page',
  imports: [DatePipe, InteractiveCalendar],
  template: `
    <div class="page-wrap">
      <div class="section-title">
        <h1>Eventos</h1>
        <hr />
        <p class="lead">Encuentros de primaria, bachillerato y familias.</p>
      </div>
      @if (eventsQuery.isPending()) {
        <p>Cargando eventos...</p>
      } @else {
        <app-interactive-calendar
          [entries]="eventEntries()"
          caption="Calendario de eventos"
          emptyText="No hay eventos este día."
        />
        <div class="grid-2">
          @for (event of eventsQuery.data() ?? []; track event.id) {
            <article class="card">
              <h2>{{ event.title }}</h2>
              <p>{{ event.description }}</p>
              <small>{{ event.startsAtUtc | date: 'medium' }} · {{ event.location }}</small>
            </article>
          } @empty {
            <p>No hay eventos publicados.</p>
          }
        </div>
      }
    </div>
  `,
})
export class EventsPage {
  private readonly http = inject(HttpClient);
  readonly eventsQuery = injectQuery(() => ({
    queryKey: ['public-events'],
    queryFn: () => lastValueFrom(this.http.get<SchoolEvent[]>('/api/public/events')),
  }));
  eventEntries(): CalendarEntry[] {
    return (this.eventsQuery.data() ?? []).map((event) => ({
      id: event.id,
      title: event.title,
      detail: `${event.location}. ${event.description}`,
      when: event.startsAtUtc,
    }));
  }
}
