import { Component, computed, inject, signal } from '@angular/core';
import { FormControl, FormGroup, ReactiveFormsModule, Validators } from '@angular/forms';
import { HttpClient } from '@angular/common/http';
import { injectMutation, injectQuery, QueryClient } from '@tanstack/angular-query';
import { lastValueFrom } from 'rxjs';
import { AlertService } from '../core/alert.service';
import { CoexistenceCase, StudentOption } from '../core/models';
import { AppModal } from '../shared/app-modal';
import { DataTable, TableActionEvent, TableColumn, TableRow } from '../shared/data-table';

@Component({
  selector: 'app-coexistence-admin-page',
  imports: [ReactiveFormsModule, DataTable, AppModal],
  template: `
    <header class="admin-page-head">
      <h1>Convivencia</h1>
      <p>Registro de situaciones Tipo I, Tipo II y Tipo III. Las consultas quedan auditadas.</p>
    </header>
    <section class="admin-board">
      <div class="admin-toolbar">
        <button type="button" class="btn-add" (click)="openForm()">
          <i class="fa-solid fa-plus" aria-hidden="true"></i>
          Agregar
        </button>
        <label class="admin-search">
          <span class="sr-only">Buscar casos</span>
          <i class="fa-solid fa-magnifying-glass" aria-hidden="true"></i>
          <input [value]="query()" (input)="setQuery($event)" placeholder="Buscar" />
        </label>
      </div>
      <app-data-table
        caption="Casos de convivencia"
        [columns]="columns"
        [rows]="rows()"
        emptyText="No hay casos registrados."
        (actionClick)="onAction($event)"
      />
    </section>
    <app-modal [open]="formOpen()" title="Nuevo caso de convivencia" (closed)="closeForm()">
      <form class="form-grid banner-form" [formGroup]="form" (ngSubmit)="save()">
        <label>
          Estudiante
          <select formControlName="studentUserId">
            <option value="">Sin estudiante asociado</option>
            @for (student of studentsQuery.data() ?? []; track student.id) {
              <option [value]="student.id">{{ student.displayName }}</option>
            }
          </select>
        </label>
        <label>
          Tipo
          <select formControlName="situationType">
            <option value="TypeI">Tipo I</option>
            <option value="TypeII">Tipo II</option>
            <option value="TypeIII">Tipo III</option>
          </select>
        </label>
        <label>Resumen <input formControlName="summary" /></label>
        <label>Detalle <textarea formControlName="details"></textarea></label>
        <div class="toolbar-actions">
          <button type="submit" [disabled]="form.invalid">Guardar caso</button>
          <button type="button" class="btn-secondary" (click)="closeForm()">Cancelar</button>
        </div>
      </form>
    </app-modal>
  `,
})
export class CoexistenceAdminPage {
  private readonly http = inject(HttpClient);
  private readonly queryClient = inject(QueryClient);
  private readonly alerts = inject(AlertService);
  readonly query = signal('');
  readonly formOpen = signal(false);
  readonly columns: TableColumn[] = [
    { key: 'student', header: 'Estudiante' },
    { key: 'type', header: 'Tipo' },
    { key: 'summary', header: 'Resumen' },
    { key: 'status', header: 'Estado', kind: 'status' },
  ];
  readonly form = new FormGroup({
    studentUserId: new FormControl('', { nonNullable: true }),
    situationType: new FormControl('TypeI', { nonNullable: true, validators: [Validators.required] }),
    summary: new FormControl('', { nonNullable: true, validators: [Validators.required] }),
    details: new FormControl('', { nonNullable: true }),
  });
  readonly studentsQuery = injectQuery(() => ({
    queryKey: ['admin-coexistence-students'],
    queryFn: () => lastValueFrom(this.http.get<StudentOption[]>('/api/admin/coexistence/students')),
  }));
  readonly casesQuery = injectQuery(() => ({
    queryKey: ['admin-coexistence-cases'],
    queryFn: () => lastValueFrom(this.http.get<CoexistenceCase[]>('/api/admin/coexistence/cases')),
  }));
  readonly rows = computed<TableRow[]>(() => {
    const value = this.query().trim().toLowerCase();
    return (this.casesQuery.data() ?? [])
      .filter((item) => !value || `${item.studentName} ${item.summary} ${item.situationType}`.toLowerCase().includes(value))
      .map((item) => ({
        id: item.id,
        cells: {
          student: item.studentName,
          type: this.typeLabel(item.situationType),
          summary: item.summary,
          status: this.statusLabel(item.status),
        },
        statuses: {
          status: {
            label: this.statusLabel(item.status),
            tone: item.status === 'Closed' ? 'ok' : item.status === 'InProgress' ? 'warn' : 'danger',
          },
        },
        actions: item.status === 'Closed'
          ? []
          : [{ id: 'close', label: 'Cerrar caso', icon: 'fa-solid fa-check', tone: 'ok' as const }],
      }));
  });
  readonly saveMutation = injectMutation(() => ({
    mutationFn: (payload: { studentUserId: string | null; situationType: string; summary: string; details: string }) =>
      lastValueFrom(this.http.post('/api/admin/coexistence/cases', payload)),
    onSuccess: async () => {
      this.closeForm();
      await this.queryClient.invalidateQueries({ queryKey: ['admin-coexistence-cases'] });
      await this.alerts.success('El caso de convivencia quedó registrado.');
    },
    onError: async () => this.alerts.error('No fue posible guardar el caso de convivencia.'),
  }));
  readonly closeMutation = injectMutation(() => ({
    mutationFn: (id: string) =>
      lastValueFrom(this.http.put(`/api/admin/coexistence/cases/${id}`, { status: 'Closed', actionsTaken: 'Caso cerrado desde el panel.' })),
    onSuccess: async () => {
      await this.queryClient.invalidateQueries({ queryKey: ['admin-coexistence-cases'] });
      await this.alerts.success('El caso de convivencia quedó cerrado.');
    },
    onError: async () => this.alerts.error('No fue posible cerrar el caso de convivencia.'),
  }));

  setQuery(event: Event): void {
    this.query.set((event.target as HTMLInputElement).value);
  }

  openForm(): void {
    this.form.reset({ studentUserId: '', situationType: 'TypeI', summary: '', details: '' });
    this.formOpen.set(true);
  }

  closeForm(): void {
    this.formOpen.set(false);
  }

  save(): void {
    const raw = this.form.getRawValue();
    this.saveMutation.mutate({
      studentUserId: raw.studentUserId || null,
      situationType: raw.situationType,
      summary: raw.summary,
      details: raw.details,
    });
  }

  async onAction(event: TableActionEvent): Promise<void> {
    if (event.actionId !== 'close') {
      return;
    }
    const confirmed = await this.alerts.confirm(
      'Cerrar caso',
      'El caso de convivencia quedará cerrado.',
      'Sí, cerrar caso',
    );
    if (confirmed) {
      this.closeMutation.mutate(event.rowId);
    }
  }

  private typeLabel(value: string): string {
    if (value === 'TypeII') {
      return 'Tipo II';
    }
    if (value === 'TypeIII') {
      return 'Tipo III';
    }
    return 'Tipo I';
  }

  private statusLabel(value: string): string {
    if (value === 'Closed') {
      return 'Cerrado';
    }
    if (value === 'InProgress') {
      return 'En proceso';
    }
    return 'Abierto';
  }
}
