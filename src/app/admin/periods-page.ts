import { Component, computed, inject, signal } from '@angular/core';
import { HttpClient } from '@angular/common/http';
import { FormControl, FormGroup, ReactiveFormsModule, Validators } from '@angular/forms';
import { RouterLink } from '@angular/router';
import { injectMutation, injectQuery, QueryClient } from '@tanstack/angular-query';
import { lastValueFrom } from 'rxjs';
import { AcademicPeriodItem } from '../core/models';
import { AlertService } from '../core/alert.service';
import { AppModal } from '../shared/app-modal';
import { DataTable, TableActionEvent, TableColumn, TableRow } from '../shared/data-table';

@Component({
  selector: 'app-periods-page',
  imports: [ReactiveFormsModule, DataTable, AppModal, RouterLink],
  template: `
    <header class="admin-page-head">
      <h1>Periodos académicos</h1>
      <p>Defina los periodos del año lectivo con su inicio y fin. Cada materia organiza varias unidades dentro de cada periodo.</p>
      <p><a routerLink="/admin/academic">Volver al área académica</a></p>
    </header>
    <section class="admin-board">
      <div class="admin-toolbar">
        <button type="button" class="btn-add" (click)="startCreate()">
          <i class="fa-solid fa-plus" aria-hidden="true"></i>
          Agregar
        </button>
      </div>
      <app-data-table
        caption="Periodos académicos"
        [columns]="columns"
        [rows]="rows()"
        emptyText="No hay periodos académicos."
        (actionClick)="onAction($event)"
      />
    </section>
    <app-modal [open]="formOpen()" [title]="editingId() ? 'Editar periodo' : 'Nuevo periodo'" (closed)="formOpen.set(false)">
      <form class="form-grid" [formGroup]="form" (ngSubmit)="save()">
        <label>Nombre <input formControlName="name" /></label>
        <label>Año <input type="number" min="2020" formControlName="schoolYear" /></label>
        <label>Orden <input type="number" min="1" formControlName="order" /></label>
        <label>Inicio <input type="date" formControlName="startsOn" /></label>
        <label>Fin <input type="date" formControlName="endsOn" /></label>
        <div class="toolbar-actions">
          <button type="submit" [disabled]="form.invalid">Guardar</button>
          <button type="button" class="btn-secondary" (click)="formOpen.set(false)">Cancelar</button>
        </div>
      </form>
    </app-modal>
  `,
})
export class PeriodsPage {
  private readonly http = inject(HttpClient);
  private readonly queryClient = inject(QueryClient);
  private readonly alerts = inject(AlertService);
  readonly formOpen = signal(false);
  readonly editingId = signal<string | null>(null);
  readonly columns: TableColumn[] = [
    { key: 'name', header: 'Periodo' },
    { key: 'year', header: 'Año' },
    { key: 'order', header: 'Orden' },
    { key: 'starts', header: 'Inicio' },
    { key: 'ends', header: 'Fin' },
    { key: 'status', header: 'Estado', kind: 'status' },
  ];
  readonly form = new FormGroup({
    name: new FormControl('', { nonNullable: true, validators: [Validators.required] }),
    schoolYear: new FormControl(new Date().getFullYear(), { nonNullable: true, validators: [Validators.required, Validators.min(2020)] }),
    order: new FormControl(1, { nonNullable: true, validators: [Validators.required, Validators.min(1)] }),
    startsOn: new FormControl('', { nonNullable: true, validators: [Validators.required] }),
    endsOn: new FormControl('', { nonNullable: true, validators: [Validators.required] }),
  });
  readonly periodsQuery = injectQuery(() => ({
    queryKey: ['admin-periods'],
    queryFn: () => lastValueFrom(this.http.get<AcademicPeriodItem[]>('/api/admin/academic/periods')),
  }));
  readonly saveMutation = injectMutation(() => ({
    mutationFn: () => {
      const body = this.form.getRawValue();
      const id = this.editingId();
      return id
        ? lastValueFrom(this.http.put(`/api/admin/academic/periods/${id}`, body))
        : lastValueFrom(this.http.post('/api/admin/academic/periods', body));
    },
    onSuccess: async () => {
      this.formOpen.set(false);
      await this.queryClient.invalidateQueries({ queryKey: ['admin-periods'] });
      await this.alerts.success('El periodo académico quedó guardado.');
    },
    onError: async (error: unknown) => this.showError(error, 'No fue posible guardar el periodo.'),
  }));
  readonly rows = computed<TableRow[]>(() =>
    (this.periodsQuery.data() ?? []).map((item) => ({
      id: item.id,
      cells: {
        name: item.name,
        year: String(item.schoolYear),
        order: String(item.order),
        starts: item.startsOn,
        ends: item.endsOn,
        status: item.isCurrent ? 'En curso' : 'Programado',
      },
      statuses: {
        status: { label: item.isCurrent ? 'En curso' : 'Programado', tone: item.isCurrent ? 'ok' : 'off' },
      },
      actions: [
        { id: 'edit', label: 'Editar periodo', icon: 'fa-solid fa-pen', tone: 'edit' as const },
        { id: 'delete', label: 'Eliminar periodo', icon: 'fa-solid fa-trash', tone: 'delete' as const },
      ],
    })),
  );

  startCreate(): void {
    this.editingId.set(null);
    this.form.reset({ name: '', schoolYear: new Date().getFullYear(), order: 1, startsOn: '', endsOn: '' });
    this.formOpen.set(true);
  }

  save(): void {
    this.saveMutation.mutate();
  }

  async onAction(event: TableActionEvent): Promise<void> {
    const period = (this.periodsQuery.data() ?? []).find((item) => item.id === event.rowId);
    if (!period) {
      return;
    }
    if (event.actionId === 'edit') {
      this.editingId.set(period.id);
      this.form.setValue({
        name: period.name,
        schoolYear: period.schoolYear,
        order: period.order,
        startsOn: period.startsOn,
        endsOn: period.endsOn,
      });
      this.formOpen.set(true);
      return;
    }
    if (event.actionId === 'delete') {
      const confirmed = await this.alerts.confirmDelete('El periodo académico se eliminará.');
      if (confirmed) {
        try {
          await lastValueFrom(this.http.delete(`/api/admin/academic/periods/${period.id}`));
          await this.queryClient.invalidateQueries({ queryKey: ['admin-periods'] });
          await this.alerts.success('El periodo académico quedó eliminado.');
        } catch (error: unknown) {
          await this.showError(error, 'No fue posible eliminar el periodo.');
        }
      }
    }
  }

  private async showError(error: unknown, fallback: string): Promise<void> {
    const message = (error as { error?: { message?: string } })?.error?.message;
    await this.alerts.error(message || fallback);
  }
}
