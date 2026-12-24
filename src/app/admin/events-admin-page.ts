import { Component, computed, inject, signal } from '@angular/core';
import { FormControl, FormGroup, ReactiveFormsModule, Validators } from '@angular/forms';
import { HttpClient } from '@angular/common/http';
import { injectMutation, injectQuery, QueryClient } from '@tanstack/angular-query';
import { lastValueFrom } from 'rxjs';
import { AlertService } from '../core/alert.service';
import { CmsWriteResponse, SchoolEvent } from '../core/models';
import { AppModal } from '../shared/app-modal';
import { DataTable, TableActionEvent, TableColumn, TableRow } from '../shared/data-table';

@Component({
  selector: 'app-events-admin-page',
  imports: [ReactiveFormsModule, DataTable, AppModal],
  template: `
    <header class="admin-page-head">
      <h1>Eventos</h1>
      <p>Administre la agenda pública de primaria, bachillerato y familias.</p>
    </header>
    <section class="admin-board">
      <div class="admin-toolbar">
        <button type="button" class="btn-add" (click)="startCreate()">
          <i class="fa-solid fa-plus" aria-hidden="true"></i>
          Agregar
        </button>
        <label class="admin-search">
          <span class="sr-only">Buscar eventos</span>
          <i class="fa-solid fa-magnifying-glass" aria-hidden="true"></i>
          <input [value]="query()" (input)="setQuery($event)" placeholder="Buscar" />
        </label>
      </div>
      <app-data-table
        caption="Listado de eventos"
        [columns]="columns"
        [rows]="rows()"
        emptyText="No hay eventos."
        (actionClick)="onAction($event)"
      />
    </section>
    <app-modal [open]="formOpen()" [title]="editingId() ? 'Editar evento' : 'Nuevo evento'" (closed)="closeForm()">
      <form class="form-grid banner-form" [formGroup]="form" (ngSubmit)="save()">
        <label>Título <input formControlName="title" /></label>
        <label>Descripción <textarea formControlName="description"></textarea></label>
        <label>Fecha y hora <input type="datetime-local" formControlName="startsAtLocal" /></label>
        <label>Lugar <input formControlName="location" /></label>
        <div class="toolbar-actions">
          <button type="submit" [disabled]="form.invalid">Guardar evento</button>
          <button type="button" class="btn-secondary" (click)="closeForm()">Cancelar</button>
        </div>
      </form>
    </app-modal>
  `,
})
export class EventsAdminPage {
  private readonly http = inject(HttpClient);
  private readonly queryClient = inject(QueryClient);
  private readonly alerts = inject(AlertService);
  readonly query = signal('');
  readonly formOpen = signal(false);
  readonly editingId = signal<string | null>(null);
  readonly columns: TableColumn[] = [
    { key: 'title', header: 'Título' },
    { key: 'location', header: 'Lugar' },
    { key: 'starts', header: 'Inicio' },
    { key: 'status', header: 'Estado', kind: 'status' },
  ];
  readonly form = new FormGroup({
    title: new FormControl('', { nonNullable: true, validators: [Validators.required] }),
    description: new FormControl('', { nonNullable: true, validators: [Validators.required] }),
    startsAtLocal: new FormControl('', { nonNullable: true, validators: [Validators.required] }),
    location: new FormControl('', { nonNullable: true, validators: [Validators.required] }),
  });
  readonly eventsQuery = injectQuery(() => ({
    queryKey: ['admin-cms-events'],
    queryFn: () => lastValueFrom(this.http.get<SchoolEvent[]>('/api/admin/cms/events')),
  }));
  readonly rows = computed<TableRow[]>(() => {
    const value = this.query().trim().toLowerCase();
    const now = Date.now();
    return (this.eventsQuery.data() ?? [])
      .filter((item) => !value || `${item.title} ${item.location}`.toLowerCase().includes(value))
      .map((item) => {
        const upcoming = new Date(item.startsAtUtc).getTime() >= now;
        return {
          id: item.id,
          cells: {
            title: item.title,
            location: item.location,
            starts: this.formatDate(item.startsAtUtc),
            status: upcoming ? 'Próximo' : 'Realizado',
          },
          statuses: {
            status: { label: upcoming ? 'Próximo' : 'Realizado', tone: upcoming ? 'ok' : 'off' },
          },
          actions: [
            { id: 'edit', label: 'Editar evento', icon: 'fa-solid fa-pen', tone: 'edit' },
            { id: 'delete', label: 'Eliminar evento', icon: 'fa-solid fa-trash', tone: 'delete' },
          ],
        };
      });
  });
  readonly saveMutation = injectMutation(() => ({
    mutationFn: (payload: { id: string | null; body: { title: string; description: string; startsAtUtc: string; location: string } }) => {
      if (payload.id) {
        return lastValueFrom(this.http.put<CmsWriteResponse<SchoolEvent>>(`/api/admin/cms/events/${payload.id}`, payload.body));
      }
      return lastValueFrom(this.http.post<CmsWriteResponse<SchoolEvent>>('/api/admin/cms/events', payload.body));
    },
    onSuccess: async (result) => {
      this.closeForm();
      await this.invalidate();
      await this.alerts.success(result.message);
    },
    onError: async () => this.alerts.error('No fue posible guardar el evento.'),
  }));
  readonly deleteMutation = injectMutation(() => ({
    mutationFn: (id: string) => lastValueFrom(this.http.delete<CmsWriteResponse<string>>(`/api/admin/cms/events/${id}`)),
    onSuccess: async (result) => {
      await this.invalidate();
      await this.alerts.success(result.message);
    },
    onError: async () => this.alerts.error('No fue posible eliminar el evento.'),
  }));

  setQuery(event: Event): void {
    this.query.set((event.target as HTMLInputElement).value);
  }

  startCreate(): void {
    this.editingId.set(null);
    this.form.reset({ title: '', description: '', startsAtLocal: '', location: '' });
    this.formOpen.set(true);
  }

  closeForm(): void {
    this.formOpen.set(false);
    this.editingId.set(null);
  }

  async onAction(event: TableActionEvent): Promise<void> {
    if (event.actionId === 'edit') {
      this.edit(event.rowId);
      return;
    }
    const confirmed = await this.alerts.confirmDelete('Este evento dejará de aparecer en la agenda pública.');
    if (confirmed) {
      this.deleteMutation.mutate(event.rowId);
    }
  }

  edit(id: string): void {
    const item = (this.eventsQuery.data() ?? []).find((event) => event.id === id);
    if (!item) {
      return;
    }
    this.editingId.set(item.id);
    this.form.setValue({
      title: item.title,
      description: item.description,
      startsAtLocal: item.startsAtUtc.slice(0, 16),
      location: item.location,
    });
    this.formOpen.set(true);
  }

  save(): void {
    const raw = this.form.getRawValue();
    this.saveMutation.mutate({
      id: this.editingId(),
      body: {
        title: raw.title,
        description: raw.description,
        startsAtUtc: new Date(raw.startsAtLocal).toISOString(),
        location: raw.location,
      },
    });
  }

  private formatDate(value: string): string {
    return new Intl.DateTimeFormat('es-CO', { dateStyle: 'short', timeStyle: 'short' }).format(new Date(value));
  }

  private async invalidate(): Promise<void> {
    await this.queryClient.invalidateQueries({ queryKey: ['admin-cms-events'] });
    await this.queryClient.invalidateQueries({ queryKey: ['public-events'] });
    await this.queryClient.invalidateQueries({ queryKey: ['public-home'] });
  }
}
