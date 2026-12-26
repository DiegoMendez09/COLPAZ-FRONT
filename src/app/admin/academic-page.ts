import { Component, inject } from '@angular/core';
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
      <p>Entre a cada curso para ver material, anuncios, foro y las unidades de cada periodo.</p>
      <p><a routerLink="/campus/schedule">Ver horario semanal</a></p>
    </header>
    <section class="moodle-cards">
      @for (course of coursesQuery.data() ?? []; track course.id) {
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
        <p>No hay cursos asignados.</p>
      }
    </section>
  `,
})
export class AcademicPage {
  private readonly http = inject(HttpClient);
  readonly coursesQuery = injectQuery(() => ({
    queryKey: ['campus-courses'],
    queryFn: () => lastValueFrom(this.http.get<CourseListItem[]>('/api/admin/academic/courses')),
  }));
}
