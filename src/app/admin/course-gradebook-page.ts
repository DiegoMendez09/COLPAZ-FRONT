import { Component, computed, inject, signal } from '@angular/core';
import { HttpClient } from '@angular/common/http';
import { ActivatedRoute, RouterLink } from '@angular/router';
import { injectQuery } from '@tanstack/angular-query';
import { lastValueFrom } from 'rxjs';
import { AuthService } from '../core/auth.service';
import { AlertService } from '../core/alert.service';
import { CourseDetail, CourseGradebook } from '../core/models';

@Component({
  selector: 'app-course-gradebook-page',
  imports: [RouterLink],
  template: `
    <p><a [routerLink]="courseLink()"><i class="fa-solid fa-arrow-left" aria-hidden="true"></i> Volver al curso</a></p>
    @if (courseQuery.data(); as course) {
      <header class="campus-course-hero">
        <p class="eyebrow">Planilla de notas · {{ course.schoolYear }}</p>
        <h1>{{ course.title }}</h1>
        <p>{{ course.groupName }} · {{ course.teacherName }}</p>
      </header>
      <section class="campus-course-section">
        <div class="admin-toolbar">
          <div>
            <h2>Notas del periodo</h2>
            <p class="muted">La nota Compucol queda en escala de 1.0 a 5.0, lista para pasarla al sistema de la institución.</p>
          </div>
          <label>
            Periodo
            <select [value]="selectedPeriodId() || gradebookQuery.data()?.academicPeriodId || ''" (change)="setPeriod($event)">
              @for (period of course.periods; track period.id) {
                <option [value]="period.id">{{ period.name }} {{ period.schoolYear }}</option>
              }
            </select>
          </label>
        </div>
        @if (gradebookQuery.data(); as book) {
          <div class="compucol-help">
            <p>Para registrar estas notas en Compucol:</p>
            <ol>
              <li>Abra <a [href]="book.compucolUrl" target="_blank" rel="noopener">{{ book.compucolUrl }}</a>.</li>
              <li>Seleccione <strong>{{ book.compucolInstitution }}</strong>.</li>
              <li>Ingrese con su usuario de docente.</li>
              <li>Elija el grupo {{ book.groupName }}, la asignatura y el {{ book.periodName }}.</li>
              <li>Pase la columna <strong>Nota Compucol</strong> de cada estudiante.</li>
            </ol>
            @if (canCopy()) {
              <button type="button" class="btn" (click)="copyCompucol(book)">Copiar notas para Compucol</button>
            }
          </div>
          <div class="gradebook-wrap">
            <table class="gradebook-table">
              <caption>Planilla de {{ book.periodName }} {{ book.schoolYear }}</caption>
              <thead>
                <tr>
                  <th>Estudiante</th>
                  @for (assessment of book.assessments; track assessment.id) {
                    <th>{{ assessment.title }}</th>
                  }
                  <th>Promedio</th>
                  <th>Nota Compucol</th>
                  <th>Desempeño</th>
                </tr>
              </thead>
              <tbody>
                @for (student of book.students; track student.studentUserId) {
                  <tr>
                    <td>{{ student.studentName }}</td>
                    @for (score of student.scores; track $index) {
                      <td>{{ score ?? '—' }}</td>
                    }
                    <td>{{ student.average ?? '—' }}</td>
                    <td>{{ student.compucolScore ?? '—' }}</td>
                    <td>{{ student.performance }}</td>
                  </tr>
                } @empty {
                  <tr>
                    <td [attr.colspan]="book.assessments.length + 4">No hay estudiantes matriculados en este grupo.</td>
                  </tr>
                }
              </tbody>
            </table>
          </div>
        } @else if (gradebookQuery.isError()) {
          <p class="alert">No fue posible cargar la planilla de notas.</p>
        } @else {
          <p>Cargando planilla...</p>
        }
      </section>
    }
  `,
})
export class CourseGradebookPage {
  private readonly http = inject(HttpClient);
  private readonly route = inject(ActivatedRoute);
  private readonly auth = inject(AuthService);
  private readonly alerts = inject(AlertService);
  readonly courseId = this.route.snapshot.paramMap.get('id') ?? '';
  readonly selectedPeriodId = signal('');
  readonly courseQuery = injectQuery(() => ({
    queryKey: ['course-detail', this.courseId],
    queryFn: () => lastValueFrom(this.http.get<CourseDetail>(`/api/admin/academic/courses/${this.courseId}`)),
  }));
  readonly gradebookQuery = injectQuery(() => ({
    queryKey: ['course-gradebook', this.courseId, this.selectedPeriodId()],
    queryFn: () => {
      const periodId = this.selectedPeriodId();
      const query = periodId ? `?periodId=${periodId}` : '';
      return lastValueFrom(this.http.get<CourseGradebook>(`/api/admin/academic/courses/${this.courseId}/gradebook${query}`));
    },
  }));
  readonly canCopy = computed(() => this.auth.hasAnyRole(['Profesor', 'Coordinador', 'Rector']));

  courseLink(): string[] {
    const base = this.route.snapshot.pathFromRoot.some((part) => part.routeConfig?.path === 'admin') ? '/admin/courses' : '/campus/courses';
    return [base, this.courseId];
  }

  setPeriod(event: Event): void {
    this.selectedPeriodId.set((event.target as HTMLSelectElement).value);
  }

  async copyCompucol(book: CourseGradebook): Promise<void> {
    const lines = [
      `Curso: ${book.courseTitle}`,
      `Grupo: ${book.groupName}`,
      `Periodo: ${book.periodName} ${book.schoolYear}`,
      'Estudiante\tNota Compucol\tDesempeño',
      ...book.students.map((student) => `${student.studentName}\t${student.compucolScore ?? ''}\t${student.performance}`),
    ];
    await navigator.clipboard.writeText(lines.join('\n'));
    await this.alerts.success('Las notas Compucol quedaron copiadas. Péguelas en el sistema de la institución.');
  }
}
