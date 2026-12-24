import { Component, computed, inject } from '@angular/core';
import { HttpClient } from '@angular/common/http';
import { injectQuery } from '@tanstack/angular-query';
import { lastValueFrom } from 'rxjs';
import { SenaAssignmentItem } from '../core/models';
import { DataTable, TableColumn, TableRow } from '../shared/data-table';

@Component({
  selector: 'app-sena-page',
  imports: [DataTable],
  template: `
    <header class="admin-page-head">
      <h1>Convenio SENA</h1>
      <p>Técnico en instalaciones eléctricas en baja tensión para décimo y once. El docente de secundaria acompaña al instructor SENA. En once hay acompañamiento de tesis y un jurado distinto. Al año siguiente rotan: el jurado toma décimo y quien acompañó once pasa a ser jurado.</p>
    </header>
    <section class="admin-board">
      <app-data-table
        caption="Asignaciones del técnico"
        [columns]="columns"
        [rows]="rows()"
        emptyText="No hay asignaciones SENA."
      />
    </section>
  `,
})
export class SenaPage {
  private readonly http = inject(HttpClient);
  readonly columns: TableColumn[] = [
    { key: 'year', header: 'Año' },
    { key: 'group', header: 'Grupo' },
    { key: 'grade', header: 'Grado' },
    { key: 'instructor', header: 'Instructor SENA' },
    { key: 'teacher', header: 'Docente acompañante' },
    { key: 'jury', header: 'Jurado' },
    { key: 'notes', header: 'Rotación' },
  ];
  readonly assignmentsQuery = injectQuery(() => ({
    queryKey: ['admin-sena'],
    queryFn: () => lastValueFrom(this.http.get<SenaAssignmentItem[]>('/api/admin/sena/assignments')),
  }));
  readonly rows = computed<TableRow[]>(() =>
    (this.assignmentsQuery.data() ?? []).map((item) => ({
      id: item.id,
      cells: {
        year: String(item.schoolYear),
        group: item.groupName,
        grade: String(item.gradeOrder),
        instructor: item.instructorName,
        teacher: item.accompanyingTeacherName,
        jury: item.juryTeacherName || '—',
        notes: item.notes,
      },
    })),
  );
}
