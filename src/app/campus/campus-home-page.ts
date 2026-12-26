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
        Aquí encuentra sus cursos del año lectivo actual.
      </p>
    </header>
    <section class="moodle-quick">
      <a routerLink="/campus/courses"><i class="fa-solid fa-book" aria-hidden="true"></i> Mis cursos</a>
      <a routerLink="/campus/calendar"><i class="fa-solid fa-calendar-check" aria-hidden="true"></i> Calendario</a>
    </section>
    <section class="moodle-cards">
      @for (course of activeCourses(); track course.id) {
        <article class="moodle-course">
          <div class="moodle-course-head">
            <i class="fa-solid fa-graduation-cap" aria-hidden="true"></i>
            <h2>{{ course.title }}</h2>
          </div>
          <p>{{ course.summary }}</p>
          <p class="muted">{{ course.groupName }} · {{ course.teacherName }} · {{ course.schoolYear }}</p>
          <a [routerLink]="['/campus/courses', course.id]" class="btn">Entrar al curso</a>
        </article>
      } @empty {
        <p>No hay cursos asignados en esta sede.</p>
      }
    </section>
    @if (archivedCourses().length > 0) {
      <section class="moodle-cards" style="margin-top: 1.2rem;">
        <h2>Cursos archivados</h2>
        @for (course of archivedCourses(); track course.id) {
          <article class="moodle-course">
            <div class="moodle-course-head">
              <i class="fa-solid fa-box-archive" aria-hidden="true"></i>
              <h2>{{ course.title }}</h2>
            </div>
            <p class="muted">{{ course.groupName }} · {{ course.schoolYear }} · Archivado</p>
            <a [routerLink]="['/campus/courses', course.id]" class="btn">Consultar archivo</a>
          </article>
        }
      </section>
    }
  `,
})
export class CampusHomePage {
  private readonly http = inject(HttpClient);
  readonly auth = inject(AuthService);
  readonly coursesQuery = injectQuery(() => ({
    queryKey: ['campus-courses'],
    queryFn: () => lastValueFrom(this.http.get<CourseListItem[]>('/api/admin/academic/courses')),
  }));
  readonly activeCourses = computed(() => (this.coursesQuery.data() ?? []).filter((course) => !course.isArchived));
  readonly archivedCourses = computed(() => (this.coursesQuery.data() ?? []).filter((course) => course.isArchived));
}
