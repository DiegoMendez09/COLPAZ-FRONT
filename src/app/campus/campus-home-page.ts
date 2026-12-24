import { Component, computed, inject } from '@angular/core';
import { HttpClient } from '@angular/common/http';
import { RouterLink } from '@angular/router';
import { injectQuery } from '@tanstack/angular-query';
import { lastValueFrom } from 'rxjs';
import { AuthService } from '../core/auth.service';
import { CourseListItem } from '../core/models';

@Component({
  selector: 'app-campus-home-page',
  imports: [RouterLink],
  template: `
    <header class="moodle-hero">
      <p class="eyebrow">Área personal</p>
      <h1>Hola, {{ auth.currentUser()?.displayName }}</h1>
      <p>
        {{ auth.currentUser()?.role }} · {{ auth.currentUser()?.campusName || 'Sede asignada' }}.
        Aquí encuentra sus cursos, avisos y horario.
      </p>
    </header>
    <section class="moodle-quick">
      <a routerLink="/campus/courses"><i class="fa-solid fa-book" aria-hidden="true"></i> Mis cursos</a>
      <a routerLink="/campus/schedule"><i class="fa-solid fa-calendar-days" aria-hidden="true"></i> Horario</a>
      <a routerLink="/campus/calendar"><i class="fa-solid fa-calendar-check" aria-hidden="true"></i> Calendario</a>
    </section>
    <section class="moodle-cards">
      @for (course of courses(); track course.id) {
        <article class="moodle-course">
          <div class="moodle-course-head">
            <i class="fa-solid fa-graduation-cap" aria-hidden="true"></i>
            <h2>{{ course.title }}</h2>
          </div>
          <p>{{ course.summary }}</p>
          <p class="muted">{{ course.groupName }} · {{ course.teacherName }}</p>
          <a [routerLink]="['/campus/courses', course.id]" class="btn">Entrar al curso</a>
        </article>
      } @empty {
        <p>No hay cursos asignados en esta sede.</p>
      }
    </section>
  `,
})
export class CampusHomePage {
  private readonly http = inject(HttpClient);
  readonly auth = inject(AuthService);
  readonly coursesQuery = injectQuery(() => ({
    queryKey: ['campus-courses'],
    queryFn: () => lastValueFrom(this.http.get<CourseListItem[]>('/api/admin/academic/courses')),
  }));
  readonly courses = computed(() => this.coursesQuery.data() ?? []);
}
