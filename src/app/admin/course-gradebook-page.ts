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
        <p class="eyebrow">{{ course.schoolYear }} · {{ course.groupName }}</p>
        <h1>{{ isTeacher() ? 'Planilla de notas' : 'Mis notas' }}</h1>
        <p>{{ course.title }}</p>
      </header>
      <section class="campus-course-section">
        <div class="admin-toolbar">
          <h2>{{ isTeacher() ? 'Notas del grupo' : 'Notas del periodo' }}</h2>
          <label>
            Periodo
            <select [value]="selectedPeriodId() || gradebookQuery.data()?.academicPeriodId || ''" (change)="setPeriod($event)">
              @for (period of course.periods; track period.id) {
                <option [value]="period.id">{{ period.name }}</option>
              }
            </select>
          </label>
        </div>
        @if (gradebookQuery.data(); as book) {
          @if (isTeacher()) {
            <div class="gradebook-actions">
              <button type="button" class="btn" (click)="downloadPeriod(book)">Descargar este periodo</button>
              <button type="button" class="btn-secondary" (click)="downloadYear(course)" [disabled]="downloadingYear()">
                Descargar el año lectivo
              </button>
            </div>
            <details class="compucol-help">
              <summary>Pasar estas notas a Compucol</summary>
              <ol>
                <li>Abra <a [href]="book.compucolUrl" target="_blank" rel="noopener">Compucol</a>.</li>
                <li>Seleccione <strong>{{ book.compucolInstitution }}</strong>.</li>
                <li>Elija el grupo {{ book.groupName }}, la asignatura y el {{ book.periodName }}.</li>
                <li>Use la columna Nota de la planilla descargada.</li>
              </ol>
            </details>
          }
          <div class="gradebook-wrap">
            <table class="gradebook-table">
              <caption>{{ isTeacher() ? book.periodName : 'Mis notas de ' + book.periodName }}</caption>
              <thead>
                <tr>
                  @if (isTeacher()) {
                    <th>Estudiante</th>
                  }
                  @for (assessment of book.assessments; track assessment.id) {
                    <th>{{ assessment.title }}</th>
                  }
                  <th>Promedio</th>
                  @if (isTeacher()) {
                    <th>Nota</th>
                  }
                  <th>Desempeño</th>
                </tr>
              </thead>
              <tbody>
                @for (student of book.students; track student.studentUserId) {
                  <tr>
                    @if (isTeacher()) {
                      <td>{{ student.studentName }}</td>
                    }
                    @for (score of student.scores; track $index) {
                      <td>{{ score ?? '—' }}</td>
                    }
                    <td>{{ student.average ?? '—' }}</td>
                    @if (isTeacher()) {
                      <td>{{ student.compucolScore ?? '—' }}</td>
                    }
                    <td>{{ student.performance }}</td>
                  </tr>
                } @empty {
                  <tr>
                    <td [attr.colspan]="columnCount(book)">No hay notas en este periodo.</td>
                  </tr>
                }
              </tbody>
            </table>
          </div>
        } @else if (gradebookQuery.isError()) {
          <p class="alert">No fue posible cargar las notas.</p>
        } @else {
          <p>Cargando notas...</p>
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
  readonly downloadingYear = signal(false);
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
  readonly isTeacher = computed(() => this.auth.hasAnyRole(['Profesor', 'Coordinador', 'Rector']));

  courseLink(): string[] {
    const base = this.route.snapshot.pathFromRoot.some((part) => part.routeConfig?.path === 'admin') ? '/admin/courses' : '/campus/courses';
    return [base, this.courseId];
  }

  setPeriod(event: Event): void {
    this.selectedPeriodId.set((event.target as HTMLSelectElement).value);
  }

  columnCount(book: CourseGradebook): number {
    return book.assessments.length + (this.isTeacher() ? 4 : 2);
  }

  downloadPeriod(book: CourseGradebook): void {
    const header = ['Estudiante', ...book.assessments.map((item) => item.title), 'Promedio', 'Nota', 'Desempeño'];
    const rows = book.students.map((student) => [
      student.studentName,
      ...student.scores.map((score) => score ?? ''),
      student.average ?? '',
      student.compucolScore ?? '',
      student.performance,
    ]);
    this.saveCsv(`${this.fileBase(book.courseTitle)}-${book.periodName}.csv`, [header, ...rows]);
  }

  async downloadYear(course: CourseDetail): Promise<void> {
    this.downloadingYear.set(true);
    try {
      const periods = [...course.periods].sort((left, right) => left.order - right.order);
      const books: CourseGradebook[] = [];
      for (const period of periods) {
        const book = await lastValueFrom(
          this.http.get<CourseGradebook>(`/api/admin/academic/courses/${this.courseId}/gradebook?periodId=${period.id}`),
        );
        books.push(book);
      }
      const names = new Map<string, string>();
      for (const book of books) {
        for (const student of book.students) {
          names.set(student.studentUserId, student.studentName);
        }
      }
      const header = ['Estudiante', ...books.map((book) => book.periodName), 'Promedio del año'];
      const rows = [...names.entries()].map(([studentId, studentName]) => {
        const notes = books.map((book) => book.students.find((student) => student.studentUserId === studentId)?.compucolScore ?? '');
        const numeric = notes.filter((note): note is number => typeof note === 'number');
        const yearAverage = numeric.length ? Math.round((numeric.reduce((sum, note) => sum + note, 0) / numeric.length) * 10) / 10 : '';
        return [studentName, ...notes, yearAverage];
      });
      this.saveCsv(`${this.fileBase(course.title)}-${course.schoolYear}.csv`, [header, ...rows]);
    } catch {
      await this.alerts.error('No fue posible descargar la planilla del año lectivo.');
    } finally {
      this.downloadingYear.set(false);
    }
  }

  private fileBase(title: string): string {
    return title.toLowerCase().replace(/[^a-z0-9]+/gi, '-').replace(/^-|-$/g, '') || 'planilla';
  }

  private saveCsv(fileName: string, rows: (string | number)[][]): void {
    const csv = rows.map((row) => row.map((value) => this.csvCell(value)).join(';')).join('\r\n');
    const blob = new Blob([`\uFEFF${csv}`], { type: 'text/csv;charset=utf-8' });
    const url = URL.createObjectURL(blob);
    const link = document.createElement('a');
    link.href = url;
    link.download = fileName;
    link.click();
    URL.revokeObjectURL(url);
  }

  private csvCell(value: string | number): string {
    const text = String(value ?? '');
    return `"${text.replaceAll('"', '""')}"`;
  }
}
