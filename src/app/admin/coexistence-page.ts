import { Component, computed, inject, signal } from '@angular/core';
import { FormControl, FormGroup, ReactiveFormsModule, Validators } from '@angular/forms';
import { HttpClient } from '@angular/common/http';
import { injectMutation, injectQuery, QueryClient } from '@tanstack/angular-query';
import { lastValueFrom } from 'rxjs';
import { CoexistenceCase, StudentOption } from '../core/models';
import { DataTable, TableActionEvent, TableColumn, TableRow } from '../shared/data-table';

@Component({
  selector: 'app-coexistence-admin-page',
  imports: [ReactiveFormsModule, DataTable],
  template: `
    <header class="admin-page-head">
      <h1>Convivencia</h1>
      <p>Registro de situaciones Tipo I, Tipo II y Tipo III. Las consultas quedan auditadas.</p>
    </header>
    <section class="admin-board">
      <div class="admin-toolbar">
        <button type="button" class="btn-add" (click)="formOpen.set(!formOpen())">
          <i class="fa-solid fa-plus" aria-hidden="true"></i>
          Agregar
        </button>
        <label class="admin-search">
          <span class="sr-only">Buscar casos</span>
          <i class="fa-solid fa-magnifying-glass" aria-hidden="true"></i>
          <input [value]="query()" (input)="setQuery($event)" placeholder="Buscar" />
        </label>
      </div>
      @if (formOpen()) {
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
            <button type="button" class="btn-secondary" (click)="formOpen.set(false)">Cancelar</button>
          </div>
        </form>
      }
      @if (message()) {
        <p class="success">{{ message() }}</p>
      }
      <app-data-table
        caption="Casos de convivencia"
        [columns]="columns"
        [rows]="rows()"
        emptyText="No hay casos registrados."
        (actionClick)="onAction($event)"
      />
    </section>
  `,
})
export class CoexistenceAdminPage {
  private readonly http = inject(HttpClient);
  private readonly queryClient = inject(QueryClient);
  readonly query = signal('');
  readonly formOpen = signal(false);
  readonly message = signal('');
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
      this.form.reset({ studentUserId: '', situationType: 'TypeI', summary: '', details: '' });
      this.formOpen.set(false);
      this.message.set('El caso de convivencia quedó registrado.');
      await this.queryClient.invalidateQueries({ queryKey: ['admin-coexistence-cases'] });
    },
  }));
  readonly closeMutation = injectMutation(() => ({
    mutationFn: (id: string) =>
      lastValueFrom(this.http.put(`/api/admin/coexistence/cases/${id}`, { status: 'Closed', actionsTaken: 'Caso cerrado desde el panel.' })),
    onSuccess: async () => {
      this.message.set('El caso de convivencia quedó cerrado.');
      await this.queryClient.invalidateQueries({ queryKey: ['admin-coexistence-cases'] });
    },
  }));

  setQuery(event: Event): void {
    this.query.set((event.target as HTMLInputElement).value);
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

  onAction(event: TableActionEvent): void {
    if (event.actionId === 'close') {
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
