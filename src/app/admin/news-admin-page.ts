import { Component, computed, inject, signal } from '@angular/core';
import { FormControl, FormGroup, ReactiveFormsModule, Validators } from '@angular/forms';
import { HttpClient } from '@angular/common/http';
import { injectMutation, injectQuery, QueryClient } from '@tanstack/angular-query';
import { lastValueFrom } from 'rxjs';
import { NewsAdmin } from '../core/models';
import { DataTable, TableActionEvent, TableColumn, TableRow } from '../shared/data-table';

@Component({
  selector: 'app-news-admin-page',
  imports: [ReactiveFormsModule, DataTable],
  template: `
    <header class="admin-page-head">
      <h1>Noticias</h1>
      <p>Administre los comunicados públicos, su publicación y su contenido.</p>
    </header>
    <section class="admin-board">
      <div class="admin-toolbar">
        <button type="button" class="btn-add" (click)="startCreate()">
          <i class="fa-solid fa-plus" aria-hidden="true"></i>
          Agregar
        </button>
        <label class="admin-search">
          <span class="sr-only">Buscar noticias</span>
          <i class="fa-solid fa-magnifying-glass" aria-hidden="true"></i>
          <input [value]="query()" (input)="setQuery($event)" placeholder="Buscar" />
        </label>
      </div>
      @if (formOpen()) {
        <form class="form-grid banner-form" [formGroup]="form" (ngSubmit)="save()">
          <label>Título <input formControlName="title" /></label>
          <label>Resumen <input formControlName="summary" /></label>
          <label>Contenido <textarea formControlName="body"></textarea></label>
          <label class="check-line"><input type="checkbox" formControlName="isPublished" /> Publicada</label>
          <div class="toolbar-actions">
            <button type="submit" [disabled]="form.invalid">Guardar noticia</button>
            <button type="button" class="btn-secondary" (click)="formOpen.set(false)">Cancelar</button>
          </div>
        </form>
      }
      @if (message()) {
        <p class="success">{{ message() }}</p>
      }
      <app-data-table
        caption="Listado de noticias"
        [columns]="columns"
        [rows]="rows()"
        emptyText="No hay noticias."
        (actionClick)="onAction($event)"
      />
    </section>
  `,
})
export class NewsAdminPage {
  private readonly http = inject(HttpClient);
  private readonly queryClient = inject(QueryClient);
  readonly query = signal('');
  readonly formOpen = signal(false);
  readonly editingId = signal<string | null>(null);
  readonly message = signal('');
  readonly columns: TableColumn[] = [
    { key: 'title', header: 'Título' },
    { key: 'summary', header: 'Resumen' },
    { key: 'published', header: 'Estado', kind: 'status' },
  ];
  readonly form = new FormGroup({
    title: new FormControl('', { nonNullable: true, validators: [Validators.required] }),
    summary: new FormControl('', { nonNullable: true, validators: [Validators.required] }),
    body: new FormControl('', { nonNullable: true, validators: [Validators.required] }),
    isPublished: new FormControl(true, { nonNullable: true }),
  });
  readonly newsQuery = injectQuery(() => ({
    queryKey: ['admin-cms-news'],
    queryFn: () => lastValueFrom(this.http.get<NewsAdmin[]>('/api/admin/cms/news')),
  }));
  readonly rows = computed<TableRow[]>(() => {
    const value = this.query().trim().toLowerCase();
    return (this.newsQuery.data() ?? [])
      .filter((item) => !value || `${item.title} ${item.summary}`.toLowerCase().includes(value))
      .map((item) => ({
        id: item.id,
        cells: { title: item.title, summary: item.summary, published: item.isPublished ? 'Publicada' : 'Borrador' },
        statuses: {
          published: { label: item.isPublished ? 'Publicada' : 'Borrador', tone: item.isPublished ? 'ok' : 'off' },
        },
        actions: [
          { id: 'edit', label: 'Editar noticia', icon: 'fa-solid fa-pen', tone: 'edit' },
          { id: 'delete', label: 'Eliminar noticia', icon: 'fa-solid fa-trash', tone: 'delete' },
        ],
      }));
  });
  readonly saveMutation = injectMutation(() => ({
    mutationFn: (payload: { id: string | null; body: ReturnType<NewsAdminPage['form']['getRawValue']> }) => {
      if (payload.id) {
        return lastValueFrom(this.http.put(`/api/admin/cms/news/${payload.id}`, payload.body));
      }
      return lastValueFrom(this.http.post('/api/admin/cms/news', payload.body));
    },
    onSuccess: async () => {
      this.formOpen.set(false);
      this.editingId.set(null);
      this.message.set('La noticia quedó guardada.');
      await this.invalidate();
    },
  }));
  readonly deleteMutation = injectMutation(() => ({
    mutationFn: (id: string) => lastValueFrom(this.http.delete(`/api/admin/cms/news/${id}`)),
    onSuccess: async () => {
      this.message.set('La noticia quedó eliminada.');
      await this.invalidate();
    },
  }));

  setQuery(event: Event): void {
    this.query.set((event.target as HTMLInputElement).value);
  }

  startCreate(): void {
    this.editingId.set(null);
    this.form.reset({ title: '', summary: '', body: '', isPublished: true });
    this.formOpen.set(true);
  }

  onAction(event: TableActionEvent): void {
    if (event.actionId === 'edit') {
      this.edit(event.rowId);
      return;
    }
    if (confirm('¿Eliminar esta noticia?')) {
      this.deleteMutation.mutate(event.rowId);
    }
  }

  edit(id: string): void {
    const item = (this.newsQuery.data() ?? []).find((news) => news.id === id);
    if (!item) {
      return;
    }
    this.editingId.set(item.id);
    this.form.setValue({
      title: item.title,
      summary: item.summary,
      body: item.body,
      isPublished: item.isPublished,
    });
    this.formOpen.set(true);
  }

  save(): void {
    this.saveMutation.mutate({ id: this.editingId(), body: this.form.getRawValue() });
  }

  private async invalidate(): Promise<void> {
    await this.queryClient.invalidateQueries({ queryKey: ['admin-cms-news'] });
    await this.queryClient.invalidateQueries({ queryKey: ['public-news'] });
    await this.queryClient.invalidateQueries({ queryKey: ['public-home'] });
  }
}
