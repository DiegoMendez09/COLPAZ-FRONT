import { Component, computed, inject } from '@angular/core';
import { HttpClient } from '@angular/common/http';
import { injectQuery } from '@tanstack/angular-query';
import { lastValueFrom } from 'rxjs';
import { ScheduleSlot } from '../core/models';
import { CampusScopeStore } from '../core/campus-scope.store';
import { DataTable, TableColumn, TableRow } from '../shared/data-table';

@Component({
  selector: 'app-schedule-page',
  imports: [DataTable],
  template: `
    <header class="admin-page-head">
      <h1>Horario semanal</h1>
      <p>Bloques por grupo, asignatura y docente.</p>
    </header>
    @if (scheduleQuery.isPending()) {
      <p>Cargando horario...</p>
    } @else {
      <div class="stack">
        @for (group of groupNames(); track group) {
          <section class="admin-board">
            <h2>Grupo {{ group }}</h2>
            <app-data-table
              [caption]="'Horario del grupo ' + group"
              [columns]="columns"
              [rows]="rowsFor(group)"
              emptyText="No hay bloques para este grupo."
            />
          </section>
        } @empty {
          <p>No hay horarios cargados.</p>
        }
      </div>
    }
  `,
})
export class SchedulePage {
  private readonly http = inject(HttpClient);
  private readonly scope = inject(CampusScopeStore);
  readonly columns: TableColumn[] = [
    { key: 'day', header: 'Día' },
    { key: 'time', header: 'Hora' },
    { key: 'subject', header: 'Asignatura' },
    { key: 'teacher', header: 'Docente' },
  ];
  readonly scheduleQuery = injectQuery(() => ({
    queryKey: ['admin-schedule', this.scope.selectedCampusId()],
    queryFn: () => lastValueFrom(this.http.get<ScheduleSlot[]>(`/api/admin/academic/schedule${this.scope.campusQuery()}`)),
  }));
  readonly groupNames = computed(() => [...new Set((this.scheduleQuery.data() ?? []).map((slot) => slot.groupName))]);

  rowsFor(groupName: string): TableRow[] {
    return (this.scheduleQuery.data() ?? [])
      .filter((slot) => slot.groupName === groupName)
      .map((slot) => ({
        id: slot.id,
        cells: {
          day: this.dayLabel(slot.dayOfWeek),
          time: `${slot.startsAt} - ${slot.endsAt}`,
          subject: slot.subjectName,
          teacher: slot.teacherName,
        },
      }));
  }

  dayLabel(day: string): string {
    const labels: Record<string, string> = {
      Monday: 'Lunes',
      Tuesday: 'Martes',
      Wednesday: 'Miércoles',
      Thursday: 'Jueves',
      Friday: 'Viernes',
    };
    return labels[day] ?? day;
  }
}
