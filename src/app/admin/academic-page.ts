import { Component, computed, inject } from '@angular/core';
import { HttpClient } from '@angular/common/http';
import { RouterLink } from '@angular/router';
import { injectQuery } from '@tanstack/angular-query';
import { lastValueFrom } from 'rxjs';
import { CourseListItem } from '../core/models';

@Component({
  selector: 'app-academic-page',
  imports: [RouterLink],
  template: `
    <header class="moodle-hero">
      <h1>Mis cursos</h1>
      <p>Cada curso pertenece a un año lectivo. Cuando el año termina, el curso queda archivado y se consulta aparte.</p>
    </header>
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
        <p>No hay cursos asignados.</p>
      }
    </section>
    @if (archivedCourses().length > 0) {
      <header class="moodle-hero" style="margin-top: 1.2rem;">
        <h2>Cursos archivados</h2>
        <p>Estos cursos son de años lectivos que ya terminaron. Puede consultarlos, sin modificarlos.</p>
      </header>
      <section class="moodle-cards">
        @for (course of archivedCourses(); track course.id) {
          <article class="moodle-course">
            <div class="moodle-course-head">
              <i class="fa-solid fa-box-archive" aria-hidden="true"></i>
              <h2>{{ course.title }}</h2>
            </div>
            <p>{{ course.summary }}</p>
            <p class="muted">{{ course.groupName }} · {{ course.teacherName }} · {{ course.schoolYear }}</p>
            <a [routerLink]="['/campus/courses', course.id]" class="btn">Consultar archivo</a>
          </article>
        }
      </section>
    }
  `,
})
export class AcademicPage {
  private readonly http = inject(HttpClient);
  readonly coursesQuery = injectQuery(() => ({
    queryKey: ['campus-courses'],
    queryFn: () => lastValueFrom(this.http.get<CourseListItem[]>('/api/admin/academic/courses')),
  }));
  readonly activeCourses = computed(() => (this.coursesQuery.data() ?? []).filter((course) => !course.isArchived));
  readonly archivedCourses = computed(() => (this.coursesQuery.data() ?? []).filter((course) => course.isArchived));
}
