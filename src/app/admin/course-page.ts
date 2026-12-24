import { Component, computed, inject, signal } from '@angular/core';
import { HttpClient } from '@angular/common/http';
import { ActivatedRoute } from '@angular/router';
import { FormControl, FormGroup, ReactiveFormsModule, Validators } from '@angular/forms';
import { injectMutation, injectQuery, QueryClient } from '@tanstack/angular-query';
import { lastValueFrom } from 'rxjs';
import { AuthService } from '../core/auth.service';
import { AlertService } from '../core/alert.service';
import { CourseDetail } from '../core/models';
import { AppModal } from '../shared/app-modal';
import { DataTable, TableColumn, TableRow } from '../shared/data-table';

@Component({
  selector: 'app-course-page',
  imports: [ReactiveFormsModule, DataTable, AppModal],
  template: `
    @if (courseQuery.isError()) {
      <p class="alert">No tiene permiso para ver este curso o el curso no existe.</p>
    } @else if (courseQuery.data(); as item) {
      <header class="admin-page-head">
        <h1>{{ item.title }}</h1>
        <p>{{ item.groupName }} · {{ item.teacherName }}</p>
        <p>{{ item.summary }}</p>
      </header>
      <section class="admin-board">
        <div class="admin-toolbar">
          <h2>Materiales</h2>
          @if (canWrite()) {
            <button type="button" class="btn-add" (click)="materialOpen.set(true)">
              <i class="fa-solid fa-plus" aria-hidden="true"></i>
              Publicar material
            </button>
          }
        </div>
        <app-data-table caption="Materiales del curso" [columns]="materialColumns" [rows]="materialRows()" emptyText="No hay materiales." />
      </section>
      <section class="admin-board" style="margin-top: 1.2rem;">
        <div class="admin-toolbar">
          <h2>Anuncios</h2>
          @if (canWrite()) {
            <button type="button" class="btn-add" (click)="announcementOpen.set(true)">
              <i class="fa-solid fa-plus" aria-hidden="true"></i>
              Publicar anuncio
            </button>
          }
        </div>
        <app-data-table caption="Anuncios del curso" [columns]="announcementColumns" [rows]="announcementRows()" emptyText="No hay anuncios." />
      </section>
      <app-modal [open]="materialOpen()" title="Publicar material" (closed)="materialOpen.set(false)">
        <form class="form-grid" [formGroup]="materialForm" (ngSubmit)="addMaterial()">
          <label>Título <input formControlName="title" /></label>
          <label>Descripción <textarea formControlName="description"></textarea></label>
          <label>Enlace <input formControlName="resourceUrl" /></label>
          <div class="toolbar-actions">
            <button type="submit" [disabled]="materialForm.invalid">Guardar material</button>
            <button type="button" class="btn-secondary" (click)="materialOpen.set(false)">Cancelar</button>
          </div>
        </form>
      </app-modal>
      <app-modal [open]="announcementOpen()" title="Publicar anuncio" (closed)="announcementOpen.set(false)">
        <form class="form-grid" [formGroup]="announcementForm" (ngSubmit)="addAnnouncement()">
          <label>Título <input formControlName="title" /></label>
          <label>Contenido <textarea formControlName="body"></textarea></label>
          <div class="toolbar-actions">
            <button type="submit" [disabled]="announcementForm.invalid">Guardar anuncio</button>
            <button type="button" class="btn-secondary" (click)="announcementOpen.set(false)">Cancelar</button>
          </div>
        </form>
      </app-modal>
    } @else {
      <p>Cargando curso...</p>
    }
  `,
})
export class CoursePage {
  private readonly http = inject(HttpClient);
  private readonly route = inject(ActivatedRoute);
  private readonly auth = inject(AuthService);
  private readonly queryClient = inject(QueryClient);
  private readonly alerts = inject(AlertService);
  readonly courseId = this.route.snapshot.paramMap.get('id') ?? '';
  readonly materialOpen = signal(false);
  readonly announcementOpen = signal(false);
  readonly materialColumns: TableColumn[] = [
    { key: 'title', header: 'Título' },
    { key: 'description', header: 'Descripción' },
    { key: 'resource', header: 'Enlace' },
  ];
  readonly announcementColumns: TableColumn[] = [
    { key: 'title', header: 'Título' },
    { key: 'body', header: 'Contenido' },
  ];
  readonly materialForm = new FormGroup({
    title: new FormControl('', { nonNullable: true, validators: [Validators.required] }),
    description: new FormControl('', { nonNullable: true, validators: [Validators.required] }),
    resourceUrl: new FormControl('', { nonNullable: true }),
  });
  readonly announcementForm = new FormGroup({
    title: new FormControl('', { nonNullable: true, validators: [Validators.required] }),
    body: new FormControl('', { nonNullable: true, validators: [Validators.required] }),
  });
  readonly courseQuery = injectQuery(() => ({
    queryKey: ['admin-course', this.courseId],
    queryFn: () => lastValueFrom(this.http.get<CourseDetail>(`/api/admin/academic/courses/${this.courseId}`)),
  }));
  readonly materialRows = computed<TableRow[]>(() =>
    (this.courseQuery.data()?.materials ?? []).map((material) => ({
      id: material.id,
      cells: {
        title: material.title,
        description: material.description,
        resource: material.resourceUrl || '—',
      },
    })),
  );
  readonly announcementRows = computed<TableRow[]>(() =>
    (this.courseQuery.data()?.announcements ?? []).map((announcement) => ({
      id: announcement.id,
      cells: {
        title: announcement.title,
        body: announcement.body,
      },
    })),
  );
  readonly materialMutation = injectMutation(() => ({
    mutationFn: () => lastValueFrom(this.http.post(`/api/admin/academic/courses/${this.courseId}/materials`, this.materialForm.getRawValue())),
    onSuccess: async () => {
      this.materialOpen.set(false);
      this.materialForm.reset({ title: '', description: '', resourceUrl: '' });
      await this.queryClient.invalidateQueries({ queryKey: ['admin-course', this.courseId] });
      await this.alerts.success('El material quedó publicado.');
    },
    onError: async () => this.alerts.error('No fue posible publicar el material.'),
  }));
  readonly announcementMutation = injectMutation(() => ({
    mutationFn: () => lastValueFrom(this.http.post(`/api/admin/academic/courses/${this.courseId}/announcements`, this.announcementForm.getRawValue())),
    onSuccess: async () => {
      this.announcementOpen.set(false);
      this.announcementForm.reset({ title: '', body: '' });
      await this.queryClient.invalidateQueries({ queryKey: ['admin-course', this.courseId] });
      await this.alerts.success('El anuncio quedó publicado.');
    },
    onError: async () => this.alerts.error('No fue posible publicar el anuncio.'),
  }));

  canWrite(): boolean {
    return this.auth.hasAnyRole(['Coordinador', 'Rector', 'Profesor']);
  }

  addMaterial(): void {
    this.materialMutation.mutate();
  }

  addAnnouncement(): void {
    this.announcementMutation.mutate();
  }
}
