import { Component, computed, inject, signal } from '@angular/core';
import { HttpClient } from '@angular/common/http';
import { FormControl, FormGroup, ReactiveFormsModule } from '@angular/forms';
import { injectMutation, injectQuery, QueryClient } from '@tanstack/angular-query';
import { lastValueFrom } from 'rxjs';
import { AuthService } from '../core/auth.service';
import { AlertService } from '../core/alert.service';
import { PublicationRequestItem } from '../core/models';
import { AppModal } from '../shared/app-modal';
import { DataTable, TableActionEvent, TableColumn, TableRow } from '../shared/data-table';

@Component({
  selector: 'app-publications-page',
  imports: [ReactiveFormsModule, DataTable, AppModal],
  template: `
    <header class="admin-page-head">
      <h1>Solicitudes de publicación</h1>
      <p>El rector y el coordinador de la sede principal revisan lo que envían las demás sedes.</p>
    </header>
    <section class="admin-board">
      <app-data-table
        caption="Solicitudes"
        [columns]="columns"
        [rows]="rows()"
        emptyText="No hay solicitudes."
        (actionClick)="onAction($event)"
      />
    </section>
    <app-modal [open]="reviewOpen()" [title]="reviewTitle()" (closed)="reviewOpen.set(false)">
      <form class="form-grid" [formGroup]="form" (ngSubmit)="submitReview()">
        <label>Observación <textarea formControlName="notes"></textarea></label>
        @if (reviewAction() === 'schedule') {
          <label>Día de publicación <input type="date" formControlName="scheduledPublishOn" /></label>
        }
        <div class="toolbar-actions">
          <button type="submit">Confirmar</button>
          <button type="button" class="btn-secondary" (click)="reviewOpen.set(false)">Cancelar</button>
        </div>
      </form>
    </app-modal>
  `,
})
export class PublicationsPage {
  private readonly http = inject(HttpClient);
  private readonly queryClient = inject(QueryClient);
  private readonly alerts = inject(AlertService);
  readonly auth = inject(AuthService);
  readonly reviewOpen = signal(false);
  readonly reviewAction = signal<'return' | 'cancel' | 'schedule'>('return');
  readonly selectedId = signal<string | null>(null);
  readonly columns: TableColumn[] = [
    { key: 'summary', header: 'Solicitud' },
    { key: 'campus', header: 'Sede' },
    { key: 'requester', header: 'Solicitante' },
    { key: 'notes', header: 'Observación' },
    { key: 'status', header: 'Estado', kind: 'status' },
  ];
  readonly form = new FormGroup({
    notes: new FormControl('', { nonNullable: true }),
    scheduledPublishOn: new FormControl('', { nonNullable: true }),
  });
  readonly requestsQuery = injectQuery(() => ({
    queryKey: ['admin-publications'],
    queryFn: () => lastValueFrom(this.http.get<PublicationRequestItem[]>('/api/admin/publications')),
  }));
  readonly acceptMutation = injectMutation(() => ({
    mutationFn: (id: string) => lastValueFrom(this.http.post(`/api/admin/publications/${id}/accept`, {})),
    onSuccess: async () => {
      await this.queryClient.invalidateQueries({ queryKey: ['admin-publications'] });
      await this.alerts.success('La solicitud quedó aceptada y publicada.');
    },
    onError: async () => this.alerts.error('No fue posible aceptar la solicitud.'),
  }));
  readonly reviewMutation = injectMutation(() => ({
    mutationFn: () => {
      const id = this.selectedId();
      const action = this.reviewAction();
      const raw = this.form.getRawValue();
      return lastValueFrom(this.http.post(`/api/admin/publications/${id}/${action}`, {
        notes: raw.notes,
        scheduledPublishOn: raw.scheduledPublishOn || null,
      }));
    },
    onSuccess: async () => {
      this.reviewOpen.set(false);
      await this.queryClient.invalidateQueries({ queryKey: ['admin-publications'] });
      await this.alerts.success('La solicitud quedó actualizada.');
    },
    onError: async () => this.alerts.error('No fue posible actualizar la solicitud.'),
  }));
  readonly rows = computed<TableRow[]>(() =>
    (this.requestsQuery.data() ?? []).map((item) => ({
      id: item.id,
      cells: {
        summary: item.summary,
        campus: item.campusName,
        requester: item.requesterName,
        notes: item.reviewNotes || (item.scheduledPublishOn ? `Programada para ${item.scheduledPublishOn}` : '—'),
        status: item.status,
      },
      statuses: {
        status: {
          label: item.status,
          tone: item.status === 'Aceptada' ? 'ok' : item.status === 'Pendiente' || item.status === 'Programada' ? 'warn' : 'off',
        },
      },
      actions: this.auth.currentUser()?.canReviewRequests && (item.status === 'Pendiente' || item.status === 'Programada' || item.status === 'Devuelta')
        ? [
            { id: 'accept', label: 'Aceptar', icon: 'fa-solid fa-check', tone: 'ok' as const },
            { id: 'return', label: 'Devolver para ajuste', icon: 'fa-solid fa-rotate-left', tone: 'edit' as const },
            { id: 'schedule', label: 'Programar publicación', icon: 'fa-solid fa-calendar-days', tone: 'toggle' as const },
            { id: 'cancel', label: 'Cancelar', icon: 'fa-solid fa-ban', tone: 'delete' as const },
          ]
        : [],
    })),
  );

  reviewTitle(): string {
    if (this.reviewAction() === 'schedule') {
      return 'Programar publicación';
    }
    if (this.reviewAction() === 'cancel') {
      return 'Cancelar solicitud';
    }
    return 'Devolver para ajuste';
  }

  async onAction(event: TableActionEvent): Promise<void> {
    this.selectedId.set(event.rowId);
    if (event.actionId === 'accept') {
      const confirmed = await this.alerts.confirm('Aceptar solicitud', 'El contenido quedará publicado.', 'Sí, aceptar');
      if (confirmed) {
        this.acceptMutation.mutate(event.rowId);
      }
      return;
    }
    if (event.actionId === 'return' || event.actionId === 'cancel' || event.actionId === 'schedule') {
      this.reviewAction.set(event.actionId);
      this.form.reset({ notes: '', scheduledPublishOn: '' });
      this.reviewOpen.set(true);
    }
  }

  submitReview(): void {
    if (this.reviewAction() === 'schedule' && !this.form.controls.scheduledPublishOn.value) {
      void this.alerts.error('Indique el día de publicación.');
      return;
    }
    this.reviewMutation.mutate();
  }
}
