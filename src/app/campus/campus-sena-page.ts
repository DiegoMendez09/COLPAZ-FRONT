import { Component, inject } from '@angular/core';
import { HttpClient } from '@angular/common/http';
import { injectQuery } from '@tanstack/angular-query';
import { lastValueFrom } from 'rxjs';
import { AuthService } from '../core/auth.service';
import { SenaAssignmentItem } from '../core/models';

@Component({
  selector: 'app-campus-sena-page',
  template: `
    <header class="moodle-hero">
      <p class="eyebrow">Convenio SENA</p>
      <h1>{{ auth.currentUser()?.role === 'Estudiante' ? 'Su formación técnica' : 'Grupos que usted acompaña' }}</h1>
      <p>
        @if (auth.currentUser()?.role === 'Estudiante') {
          Aquí ve el técnico de su grupo, el instructor SENA y el docente del colegio que lo acompaña.
        } @else {
          Aquí ve los grupos del convenio donde usted es docente acompañante o jurado.
        }
        Esta página solo aparece si usted hace parte del convenio.
      </p>
    </header>
    <section class="moodle-cards">
      @for (item of assignments(); track item.id) {
        <article class="moodle-course">
          <div class="moodle-course-head">
            <i class="fa-solid fa-bolt" aria-hidden="true"></i>
            <h2>{{ item.programName }}</h2>
          </div>
          <p><strong>Año:</strong> {{ item.schoolYear }}</p>
          <p><strong>Sede:</strong> {{ item.campusName }}</p>
          <p><strong>Grupo:</strong> {{ item.groupName }} · grado {{ item.gradeOrder }}</p>
          <p><strong>Instructor SENA:</strong> {{ item.instructorName }}</p>
          <p><strong>Docente del colegio:</strong> {{ item.accompanyingTeacherName }}</p>
          @if (item.juryTeacherName) {
            <p><strong>Jurado:</strong> {{ item.juryTeacherName }}</p>
          }
          @if (item.notes) {
            <p><strong>Cómo se organiza:</strong> {{ item.notes }}</p>
          }
          <p class="muted">
            @if (auth.currentUser()?.role === 'Estudiante') {
              Usted estudia este técnico con el instructor SENA y el acompañamiento del docente del colegio.
            } @else {
              Usted acompaña este grupo en el convenio. El instructor SENA orienta la formación técnica.
            }
          </p>
        </article>
      } @empty {
        <p>Usted no hace parte del convenio SENA en este momento.</p>
      }
    </section>
  `,
})
export class CampusSenaPage {
  private readonly http = inject(HttpClient);
  readonly auth = inject(AuthService);
  readonly assignmentsQuery = injectQuery(() => ({
    queryKey: ['campus-sena-mine'],
    queryFn: () => lastValueFrom(this.http.get<SenaAssignmentItem[]>('/api/admin/sena/mine')),
  }));

  assignments(): SenaAssignmentItem[] {
    return this.assignmentsQuery.data() ?? [];
  }
}
