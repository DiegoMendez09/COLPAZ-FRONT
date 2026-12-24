import { Component, computed, inject, signal } from '@angular/core';
import { HttpClient } from '@angular/common/http';
import { FormControl, FormGroup, ReactiveFormsModule, Validators } from '@angular/forms';
import { injectMutation, injectQuery, QueryClient } from '@tanstack/angular-query';
import { lastValueFrom } from 'rxjs';
import { AlertService } from '../core/alert.service';
import { CounselingNote, StudentOption } from '../core/models';
import { AppModal } from '../shared/app-modal';
import { DataTable, TableColumn, TableRow } from '../shared/data-table';

@Component({
  selector: 'app-counseling-page',
  imports: [ReactiveFormsModule, DataTable, AppModal],
  template: `
    <header class="admin-page-head">
      <h1>Psicoorientación</h1>
      <p>Las consultas y escrituras de seguimiento quedan auditadas.</p>
    </header>
    <section class="admin-board">
      <div class="admin-toolbar">
        <button type="button" class="btn-add" (click)="openForm()">
          <i class="fa-solid fa-plus" aria-hidden="true"></i>
          Agregar
        </button>
        <label class="admin-search">
          <span class="sr-only">Buscar notas</span>
          <i class="fa-solid fa-magnifying-glass" aria-hidden="true"></i>
          <input [value]="query()" (input)="setQuery($event)" placeholder="Buscar" />
        </label>
      </div>
      <app-data-table
        caption="Notas de seguimiento"
        [columns]="columns"
        [rows]="rows()"
        emptyText="No hay notas de seguimiento."
      />
    </section>
    <app-modal [open]="formOpen()" title="Nueva nota de seguimiento" (closed)="closeForm()">
      <form class="form-grid banner-form" [formGroup]="form" (ngSubmit)="save()">
        <label>
          Estudiante
          <select formControlName="studentUserId">
            <option value="">Seleccione un estudiante</option>
            @for (student of studentsQuery.data() ?? []; track student.id) {
              <option [value]="student.id">{{ student.displayName }}</option>
            }
          </select>
        </label>
        <label>Resumen <input formControlName="summary" /></label>
        <label>Detalle <textarea formControlName="details"></textarea></label>
        <div class="toolbar-actions">
          <button type="submit" [disabled]="form.invalid">
            <i class="fa-solid fa-floppy-disk" aria-hidden="true"></i>
            Guardar nota
          </button>
          <button type="button" class="btn-secondary" (click)="closeForm()">Cancelar</button>
        </div>
      </form>
    </app-modal>
  `,
})
export class CounselingPage {
  private readonly http = inject(HttpClient);
  private readonly queryClient = inject(QueryClient);
  private readonly alerts = inject(AlertService);
  readonly query = signal('');
  readonly formOpen = signal(false);
  readonly columns: TableColumn[] = [
    { key: 'student', header: 'Estudiante' },
    { key: 'summary', header: 'Resumen' },
    { key: 'details', header: 'Detalle' },
    { key: 'created', header: 'Fecha' },
  ];
  readonly form = new FormGroup({
    studentUserId: new FormControl('', { nonNullable: true, validators: [Validators.required] }),
    summary: new FormControl('', { nonNullable: true, validators: [Validators.required] }),
    details: new FormControl('', { nonNullable: true }),
  });
  readonly studentsQuery = injectQuery(() => ({
    queryKey: ['admin-counseling-students'],
    queryFn: () => lastValueFrom(this.http.get<StudentOption[]>('/api/admin/counseling/students')),
  }));
  readonly notesQuery = injectQuery(() => ({
    queryKey: ['admin-counseling-notes'],
    queryFn: () => lastValueFrom(this.http.get<CounselingNote[]>('/api/admin/counseling/notes')),
  }));
  readonly rows = computed<TableRow[]>(() => {
    const value = this.query().trim().toLowerCase();
    return (this.notesQuery.data() ?? [])
      .filter((note) => !value || `${note.studentName} ${note.summary} ${note.details}`.toLowerCase().includes(value))
      .map((note) => ({
        id: note.id,
        cells: {
          student: note.studentName,
          summary: note.summary,
          details: note.details,
          created: new Intl.DateTimeFormat('es-CO', { dateStyle: 'short', timeStyle: 'short' }).format(new Date(note.createdAtUtc)),
        },
      }));
  });
  readonly saveMutation = injectMutation(() => ({
    mutationFn: (payload: ReturnType<CounselingPage['form']['getRawValue']>) =>
      lastValueFrom(this.http.post<CounselingNote>('/api/admin/counseling/notes', payload)),
    onSuccess: async () => {
      this.closeForm();
      await this.queryClient.invalidateQueries({ queryKey: ['admin-counseling-notes'] });
      await this.alerts.success('La nota de seguimiento quedó registrada.');
    },
    onError: async () => this.alerts.error('No fue posible guardar la nota de seguimiento.'),
  }));

  setQuery(event: Event): void {
    this.query.set((event.target as HTMLInputElement).value);
  }

  openForm(): void {
    this.form.reset({ studentUserId: '', summary: '', details: '' });
    this.formOpen.set(true);
  }

  closeForm(): void {
    this.formOpen.set(false);
  }

  save(): void {
    if (this.form.invalid) {
      return;
    }
    this.saveMutation.mutate(this.form.getRawValue());
  }
}
