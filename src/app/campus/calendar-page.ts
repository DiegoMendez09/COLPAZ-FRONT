import { Component, computed, inject, signal } from '@angular/core';
import { HttpClient } from '@angular/common/http';
import { injectQuery } from '@tanstack/angular-query';
import { lastValueFrom } from 'rxjs';
import { AuthService } from '../core/auth.service';
import { AcademicPeriodItem, CalendarEntry, CourseActivityItem } from '../core/models';
import { InteractiveCalendar } from '../shared/interactive-calendar';

@Component({
  selector: 'app-calendar-page',
  imports: [InteractiveCalendar],
  template: `
    <header class="moodle-hero">
      <p class="eyebrow">Campus virtual</p>
      <h1>{{ title() }}</h1>
      <p>{{ intro() }}</p>
    </header>
    <label class="calendar-filter">
      Periodo
      <select [value]="periodId()" (change)="setPeriod($event)">
        <option value="">Todos los periodos</option>
        @for (period of periodsQuery.data() ?? []; track period.id) {
          <option [value]="period.id">{{ period.name }} {{ period.schoolYear }}</option>
        }
      </select>
    </label>
    @if (isTeacherView()) {
      <section class="calendar-summary">
        <article class="card">
          <h2>Actividades publicadas</h2>
          <p>{{ activities().length }} en el filtro actual.</p>
        </article>
        <article class="card">
          <h2>Cursos con entregas</h2>
          <p>{{ courseCount() }} cursos tienen actividades en el calendario.</p>
        </article>
      </section>
    } @else {
      <section class="calendar-summary">
        <article class="card">
          <h2>Por entregar</h2>
          <p>{{ pendingCount() }} actividades todavía no vencen.</p>
        </article>
        <article class="card">
          <h2>Vencidas</h2>
          <p>{{ overdueCount() }} actividades ya pasaron la fecha de entrega.</p>
        </article>
      </section>
    }
    <app-interactive-calendar
      [entries]="entries()"
      [caption]="title()"
      [emptyText]="emptyText()"
      [openLabel]="isTeacherView() ? 'Ver curso' : 'Ir a la actividad'"
    />
  `,
})
export class CalendarPage {
  private readonly http = inject(HttpClient);
  readonly auth = inject(AuthService);
  readonly periodId = signal('');
  readonly periodsQuery = injectQuery(() => ({
    queryKey: ['academic-periods'],
    queryFn: () => lastValueFrom(this.http.get<AcademicPeriodItem[]>('/api/admin/academic/periods')),
  }));
  readonly calendarQuery = injectQuery(() => ({
    queryKey: ['academic-calendar', this.periodId()],
    queryFn: () => {
      const period = this.periodId();
      const query = period ? `?periodId=${period}` : '';
      return lastValueFrom(this.http.get<CourseActivityItem[]>(`/api/admin/academic/calendar${query}`));
    },
  }));
  readonly activities = computed(() => this.calendarQuery.data() ?? []);
  readonly entries = computed<CalendarEntry[]>(() =>
    this.activities().map((item) => ({
      id: item.id,
      title: this.isTeacherView() ? `${item.courseTitle}: ${item.title}` : item.title,
      detail: this.isTeacherView()
        ? `${item.groupName} · ${item.periodName} ${item.schoolYear}. ${item.description}`
        : `${item.courseTitle} · ${item.teacherName}. ${item.description}`,
      when: item.dueAtUtc,
      href: this.courseHref(item.courseId),
    })),
  );
  readonly courseCount = computed(() => new Set(this.activities().map((item) => item.courseId)).size);
  readonly pendingCount = computed(() => this.activities().filter((item) => new Date(item.dueAtUtc).getTime() >= Date.now()).length);
  readonly overdueCount = computed(() => this.activities().filter((item) => new Date(item.dueAtUtc).getTime() < Date.now()).length);

  isTeacherView(): boolean {
    return this.auth.hasAnyRole(['Profesor', 'Coordinador', 'Rector']);
  }

  title(): string {
    return this.isTeacherView() ? 'Calendario docente' : 'Calendario de entregas';
  }

  intro(): string {
    return this.isTeacherView()
      ? 'Aquí ve las actividades que dejó en el campus, organizadas por fecha de entrega y periodo académico.'
      : 'Aquí ve las entregas de sus cursos. Toque un día para saber qué debe entregar y en qué asignatura.';
  }

  emptyText(): string {
    return this.isTeacherView() ? 'No hay actividades publicadas este día.' : 'No tiene entregas este día.';
  }

  setPeriod(event: Event): void {
    this.periodId.set((event.target as HTMLSelectElement).value);
  }

  private courseHref(courseId: string): string {
    return this.auth.hasAnyRole(['Coordinador', 'Rector']) ? `/admin/courses/${courseId}` : `/campus/courses/${courseId}`;
  }
}
