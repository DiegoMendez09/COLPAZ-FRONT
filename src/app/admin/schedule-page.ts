import { Component, computed, inject, signal } from '@angular/core';
import { HttpClient } from '@angular/common/http';
import { FormControl, FormGroup, ReactiveFormsModule, Validators } from '@angular/forms';
import { Router } from '@angular/router';
import { injectMutation, injectQuery, QueryClient } from '@tanstack/angular-query';
import { lastValueFrom } from 'rxjs';
import { AcademicStructure, ScheduleSlot } from '../core/models';
import { AlertService } from '../core/alert.service';
import { AuthService } from '../core/auth.service';
import { CampusScopeStore } from '../core/campus-scope.store';
import { AppModal } from '../shared/app-modal';
import { DataTable, TableActionEvent, TableColumn, TableRow } from '../shared/data-table';

interface AcademicPerson {
  id: string;
  displayName: string;
  role: string;
}

@Component({
  selector: 'app-schedule-page',
  imports: [DataTable, AppModal, ReactiveFormsModule],
  template: `
    <header [class]="isAdmin() ? 'admin-page-head' : 'moodle-hero'">
      <h1>Horario semanal</h1>
      <p>Bloques por grupo, asignatura y docente.</p>
    </header>
    @if (isAdmin()) {
      <section class="admin-board">
        <div class="admin-toolbar">
          <button type="button" class="btn-add" (click)="startCreate()">
            <i class="fa-solid fa-plus" aria-hidden="true"></i>
            Agregar bloque
          </button>
        </div>
        <app-data-table
          caption="Horario semanal"
          [columns]="adminColumns"
          [rows]="adminRows()"
          emptyText="No hay bloques de horario."
          (actionClick)="onAction($event)"
        />
      </section>
    } @else if (scheduleQuery.isPending()) {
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
    <app-modal [open]="formOpen()" [title]="editingId() ? 'Editar bloque' : 'Nuevo bloque'" (closed)="formOpen.set(false)">
      <form class="form-grid" [formGroup]="form" (ngSubmit)="save()">
        <label>Grupo
          <select formControlName="schoolGroupId">
            <option value="">Seleccione</option>
            @for (group of structureQuery.data()?.groups ?? []; track group.id) {
              <option [value]="group.id">{{ group.name }}</option>
            }
          </select>
        </label>
        <label>Asignatura
          <select formControlName="subjectId">
            <option value="">Seleccione</option>
            @for (subject of structureQuery.data()?.subjects ?? []; track subject.id) {
              <option [value]="subject.id">{{ subject.name }}</option>
            }
          </select>
        </label>
        <label>Docente
          <select formControlName="teacherUserId">
            <option value="">Seleccione</option>
            @for (teacher of teachers(); track teacher.id) {
              <option [value]="teacher.id">{{ teacher.displayName }}</option>
            }
          </select>
        </label>
        <label>Día
          <select formControlName="dayOfWeek">
            <option value="Monday">Lunes</option>
            <option value="Tuesday">Martes</option>
            <option value="Wednesday">Miércoles</option>
            <option value="Thursday">Jueves</option>
            <option value="Friday">Viernes</option>
          </select>
        </label>
        <label>Inicio <input type="time" formControlName="startsAt" /></label>
        <label>Fin <input type="time" formControlName="endsAt" /></label>
        <div class="toolbar-actions">
          <button type="submit" [disabled]="form.invalid">Guardar bloque</button>
          <button type="button" class="btn-secondary" (click)="formOpen.set(false)">Cancelar</button>
        </div>
      </form>
    </app-modal>
  `,
})
export class SchedulePage {
  private readonly http = inject(HttpClient);
  private readonly router = inject(Router);
  private readonly queryClient = inject(QueryClient);
  private readonly alerts = inject(AlertService);
  private readonly auth = inject(AuthService);
  private readonly scope = inject(CampusScopeStore);
  readonly formOpen = signal(false);
  readonly editingId = signal<string | null>(null);
  readonly columns: TableColumn[] = [
    { key: 'day', header: 'Día' },
    { key: 'time', header: 'Hora' },
    { key: 'subject', header: 'Asignatura' },
    { key: 'teacher', header: 'Docente' },
  ];
  readonly adminColumns: TableColumn[] = [
    { key: 'group', header: 'Grupo' },
    { key: 'day', header: 'Día' },
    { key: 'time', header: 'Hora' },
    { key: 'subject', header: 'Asignatura' },
    { key: 'teacher', header: 'Docente' },
  ];
  readonly form = new FormGroup({
    schoolGroupId: new FormControl('', { nonNullable: true, validators: [Validators.required] }),
    subjectId: new FormControl('', { nonNullable: true, validators: [Validators.required] }),
    teacherUserId: new FormControl('', { nonNullable: true, validators: [Validators.required] }),
    dayOfWeek: new FormControl('Monday', { nonNullable: true, validators: [Validators.required] }),
    startsAt: new FormControl('07:00', { nonNullable: true, validators: [Validators.required] }),
    endsAt: new FormControl('08:00', { nonNullable: true, validators: [Validators.required] }),
  });
  readonly scheduleQuery = injectQuery(() => ({
    queryKey: ['admin-schedule', this.scope.selectedCampusId()],
    queryFn: () => lastValueFrom(this.http.get<ScheduleSlot[]>(`/api/admin/academic/schedule${this.scope.campusQuery()}`)),
  }));
  readonly structureQuery = injectQuery(() => ({
    queryKey: ['admin-structure', this.scope.selectedCampusId()],
    queryFn: () => lastValueFrom(this.http.get<AcademicStructure>(`/api/admin/academic/structure${this.scope.campusQuery()}`)),
    enabled: this.isAdmin(),
  }));
  readonly peopleQuery = injectQuery(() => ({
    queryKey: ['admin-academic-people', this.scope.selectedCampusId()],
    queryFn: () => lastValueFrom(this.http.get<AcademicPerson[]>(`/api/admin/academic/people${this.scope.campusQuery()}`)),
    enabled: this.isAdmin(),
  }));
  readonly saveMutation = injectMutation(() => ({
    mutationFn: () => {
      const body = this.form.getRawValue();
      const id = this.editingId();
      return id
        ? lastValueFrom(this.http.put(`/api/admin/academic/schedule/${id}`, body))
        : lastValueFrom(this.http.post('/api/admin/academic/schedule', body));
    },
    onSuccess: async () => {
      this.formOpen.set(false);
      await this.queryClient.invalidateQueries({ queryKey: ['admin-schedule'] });
      await this.alerts.success('El bloque de horario quedó guardado.');
    },
    onError: async (error: unknown) => this.showError(error, 'No fue posible guardar el bloque.'),
  }));
  readonly groupNames = computed(() => [...new Set((this.scheduleQuery.data() ?? []).map((slot) => slot.groupName))]);
  readonly adminRows = computed<TableRow[]>(() =>
    (this.scheduleQuery.data() ?? []).map((slot) => ({
      id: slot.id,
      cells: {
        group: slot.groupName,
        day: this.dayLabel(slot.dayOfWeek),
        time: `${slot.startsAt} - ${slot.endsAt}`,
        subject: slot.subjectName,
        teacher: slot.teacherName,
      },
      actions: [
        { id: 'edit', label: 'Editar bloque', icon: 'fa-solid fa-pen', tone: 'edit' as const },
        { id: 'delete', label: 'Eliminar bloque', icon: 'fa-solid fa-trash', tone: 'delete' as const },
      ],
    })),
  );

  isAdmin(): boolean {
    return this.router.url.startsWith('/admin');
  }

  teachers(): AcademicPerson[] {
    return (this.peopleQuery.data() ?? []).filter((person) => person.role === 'Profesor');
  }

  startCreate(): void {
    this.editingId.set(null);
    this.form.reset({
      schoolGroupId: '',
      subjectId: '',
      teacherUserId: '',
      dayOfWeek: 'Monday',
      startsAt: '07:00',
      endsAt: '08:00',
    });
    this.formOpen.set(true);
  }

  save(): void {
    this.saveMutation.mutate();
  }

  async onAction(event: TableActionEvent): Promise<void> {
    const slot = (this.scheduleQuery.data() ?? []).find((item) => item.id === event.rowId);
    if (!slot) {
      return;
    }
    if (event.actionId === 'edit') {
      this.editingId.set(slot.id);
      this.form.setValue({
        schoolGroupId: slot.schoolGroupId,
        subjectId: slot.subjectId,
        teacherUserId: slot.teacherUserId,
        dayOfWeek: slot.dayOfWeek,
        startsAt: slot.startsAt,
        endsAt: slot.endsAt,
      });
      this.formOpen.set(true);
      return;
    }
    if (event.actionId === 'delete') {
      const confirmed = await this.alerts.confirmDelete('El bloque de horario se eliminará.');
      if (confirmed) {
        await lastValueFrom(this.http.delete(`/api/admin/academic/schedule/${slot.id}`));
        await this.queryClient.invalidateQueries({ queryKey: ['admin-schedule'] });
        await this.alerts.success('El bloque de horario quedó eliminado.');
      }
    }
  }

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

  private async showError(error: unknown, fallback: string): Promise<void> {
    const message = (error as { error?: { message?: string } })?.error?.message;
    await this.alerts.error(message || fallback);
  }
}
