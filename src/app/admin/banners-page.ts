import { Component, computed, inject, signal } from '@angular/core';
import { FormControl, FormGroup, ReactiveFormsModule, Validators } from '@angular/forms';
import { HttpClient } from '@angular/common/http';
import { injectMutation, injectQuery, QueryClient } from '@tanstack/angular-query';
import { lastValueFrom } from 'rxjs';
import { AlertService } from '../core/alert.service';
import { BannerItem, CmsWriteResponse } from '../core/models';
import { AppModal } from '../shared/app-modal';
import { DataTable, TableActionEvent, TableColumn, TableRow } from '../shared/data-table';

@Component({
  selector: 'app-banners-page',
  imports: [ReactiveFormsModule, DataTable, AppModal],
  template: `
    <header class="admin-page-head">
      <h1>Banners</h1>
      <p>Administre los contenidos destacados de la página de inicio, su orden y su visibilidad.</p>
    </header>

    <section class="admin-board">
      <div class="admin-toolbar">
        <button type="button" class="btn-add" (click)="startCreate()">
          <i class="fa-solid fa-plus" aria-hidden="true"></i>
          Agregar
        </button>
        <label class="admin-search">
          <span class="sr-only">Buscar banners</span>
          <i class="fa-solid fa-magnifying-glass" aria-hidden="true"></i>
          <input [value]="query()" (input)="setQuery($event)" placeholder="Buscar" />
        </label>
      </div>

      <app-data-table
        caption="Listado de banners"
        [columns]="columns"
        [rows]="rows()"
        emptyText="No hay banners para mostrar."
        (actionClick)="onAction($event)"
      />
    </section>
    <app-modal [open]="formOpen()" [title]="editingId() ? 'Editar banner' : 'Nuevo banner'" (closed)="closeForm()">
      <form class="form-grid banner-form" [formGroup]="form" (ngSubmit)="save()">
        <label>Título <input formControlName="title" /></label>
        <label>Resumen <input formControlName="summary" /></label>
        <label>Imagen <input formControlName="imageUrl" /></label>
        <label>Enlace <input formControlName="linkUrl" /></label>
        <label>Texto del botón <input formControlName="callToAction" /></label>
        <label>Orden <input type="number" formControlName="sortOrder" /></label>
        <label>Publicación <input type="datetime-local" formControlName="publishedAtLocal" /></label>
        <label>Despublicación <input type="datetime-local" formControlName="unpublishedAtLocal" /></label>
        <label class="check-line"><input type="checkbox" formControlName="isVisible" /> Visible</label>
        <div class="toolbar-actions">
          <button type="submit" [disabled]="form.invalid">Guardar banner</button>
          <button type="button" class="btn-secondary" (click)="closeForm()">Cancelar</button>
        </div>
      </form>
    </app-modal>
  `,
})
export class BannersPage {
  private readonly http = inject(HttpClient);
  private readonly queryClient = inject(QueryClient);
  private readonly alerts = inject(AlertService);
  readonly query = signal('');
  readonly formOpen = signal(false);
  readonly editingId = signal<string | null>(null);
  readonly columns: TableColumn[] = [
    { key: 'image', header: 'Imagen', kind: 'image' },
    { key: 'title', header: 'Título' },
    { key: 'sortOrder', header: 'Orden' },
    { key: 'status', header: 'Estado', kind: 'status' },
    { key: 'published', header: 'Publicación' },
    { key: 'unpublished', header: 'Despublicación' },
  ];
  readonly form = new FormGroup({
    title: new FormControl('', { nonNullable: true, validators: [Validators.required] }),
    summary: new FormControl('', { nonNullable: true, validators: [Validators.required] }),
    imageUrl: new FormControl('/banner-welcome.svg', { nonNullable: true, validators: [Validators.required] }),
    linkUrl: new FormControl('/', { nonNullable: true, validators: [Validators.required] }),
    callToAction: new FormControl('Conoce más', { nonNullable: true, validators: [Validators.required] }),
    sortOrder: new FormControl(0, { nonNullable: true, validators: [Validators.required] }),
    isVisible: new FormControl(true, { nonNullable: true }),
    publishedAtLocal: new FormControl('', { nonNullable: true }),
    unpublishedAtLocal: new FormControl('', { nonNullable: true }),
  });
  readonly bannersQuery = injectQuery(() => ({
    queryKey: ['admin-cms-banners'],
    queryFn: () => lastValueFrom(this.http.get<BannerItem[]>('/api/admin/cms/banners')),
  }));
  readonly rows = computed<TableRow[]>(() => {
    const value = this.query().trim().toLowerCase();
    return (this.bannersQuery.data() ?? [])
      .filter((item) => !value || `${item.title} ${item.summary}`.toLowerCase().includes(value))
      .map((item) => ({
        id: item.id,
        imageAlt: item.title,
        cells: {
          image: item.imageUrl,
          title: item.title,
          sortOrder: String(item.sortOrder),
          status: item.isVisible ? 'Visible' : 'Oculto',
          published: item.publishedAtUtc ? this.formatDate(item.publishedAtUtc) : '—',
          unpublished: item.unpublishedAtUtc ? this.formatDate(item.unpublishedAtUtc) : '—',
        },
        statuses: {
          status: { label: item.isVisible ? 'Visible' : 'Oculto', tone: item.isVisible ? 'ok' : 'off' },
        },
        actions: [
          { id: 'edit', label: 'Editar banner', icon: 'fa-solid fa-pen', tone: 'edit' },
          { id: 'toggle', label: item.isVisible ? 'Ocultar banner' : 'Mostrar banner', icon: 'fa-solid fa-toggle-on', tone: 'toggle' },
          { id: 'delete', label: 'Eliminar banner', icon: 'fa-solid fa-trash', tone: 'delete' },
        ],
      }));
  });
  readonly saveMutation = injectMutation(() => ({
    mutationFn: (payload: { id: string | null; body: Record<string, unknown> }) => {
      if (payload.id) {
        return lastValueFrom(this.http.put<CmsWriteResponse<BannerItem>>(`/api/admin/cms/banners/${payload.id}`, payload.body));
      }
      return lastValueFrom(this.http.post<CmsWriteResponse<BannerItem>>('/api/admin/cms/banners', payload.body));
    },
    onSuccess: async (result) => {
      this.closeForm();
      await this.invalidate();
      await this.alerts.success(result.message);
    },
    onError: async () => this.alerts.error('No fue posible guardar el banner.'),
  }));
  readonly toggleMutation = injectMutation(() => ({
    mutationFn: (id: string) => lastValueFrom(this.http.post<CmsWriteResponse<BannerItem>>(`/api/admin/cms/banners/${id}/toggle`, {})),
    onSuccess: async (result) => {
      await this.invalidate();
      await this.alerts.success(result.message);
    },
    onError: async () => this.alerts.error('No fue posible cambiar la visibilidad del banner.'),
  }));
  readonly deleteMutation = injectMutation(() => ({
    mutationFn: (id: string) => lastValueFrom(this.http.delete<CmsWriteResponse<string>>(`/api/admin/cms/banners/${id}`)),
    onSuccess: async (result) => {
      await this.invalidate();
      await this.alerts.success(result.message);
    },
    onError: async () => this.alerts.error('No fue posible eliminar el banner.'),
  }));

  setQuery(event: Event): void {
    this.query.set((event.target as HTMLInputElement).value);
  }

  startCreate(): void {
    this.editingId.set(null);
    this.form.reset({
      title: '',
      summary: '',
      imageUrl: '/banner-welcome.svg',
      linkUrl: '/',
      callToAction: 'Conoce más',
      sortOrder: 0,
      isVisible: true,
      publishedAtLocal: '',
      unpublishedAtLocal: '',
    });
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
    if (event.actionId === 'toggle') {
      const confirmed = await this.alerts.confirm(
        'Cambiar visibilidad',
        'El banner cambiará su visibilidad en la página de inicio.',
        'Sí, cambiar',
      );
      if (confirmed) {
        this.toggleMutation.mutate(event.rowId);
      }
      return;
    }
    const confirmed = await this.alerts.confirmDelete('Este banner dejará de mostrarse en el portal.');
    if (confirmed) {
      this.deleteMutation.mutate(event.rowId);
    }
  }

  edit(id: string): void {
    const banner = (this.bannersQuery.data() ?? []).find((item) => item.id === id);
    if (!banner) {
      return;
    }
    this.editingId.set(banner.id);
    this.form.setValue({
      title: banner.title,
      summary: banner.summary,
      imageUrl: banner.imageUrl,
      linkUrl: banner.linkUrl,
      callToAction: banner.callToAction,
      sortOrder: banner.sortOrder,
      isVisible: banner.isVisible,
      publishedAtLocal: banner.publishedAtUtc ? banner.publishedAtUtc.slice(0, 16) : '',
      unpublishedAtLocal: banner.unpublishedAtUtc ? banner.unpublishedAtUtc.slice(0, 16) : '',
    });
    this.formOpen.set(true);
  }

  save(): void {
    const raw = this.form.getRawValue();
    this.saveMutation.mutate({
      id: this.editingId(),
      body: {
        title: raw.title,
        summary: raw.summary,
        imageUrl: raw.imageUrl,
        linkUrl: raw.linkUrl,
        callToAction: raw.callToAction,
        sortOrder: Number(raw.sortOrder),
        isVisible: raw.isVisible,
        publishedAtUtc: raw.publishedAtLocal ? new Date(raw.publishedAtLocal).toISOString() : null,
        unpublishedAtUtc: raw.unpublishedAtLocal ? new Date(raw.unpublishedAtLocal).toISOString() : null,
      },
    });
  }

  private formatDate(value: string): string {
    return new Intl.DateTimeFormat('es-CO', { dateStyle: 'short', timeStyle: 'short' }).format(new Date(value));
  }

  private async invalidate(): Promise<void> {
    await this.queryClient.invalidateQueries({ queryKey: ['admin-cms-banners'] });
    await this.queryClient.invalidateQueries({ queryKey: ['public-home'] });
  }
}
