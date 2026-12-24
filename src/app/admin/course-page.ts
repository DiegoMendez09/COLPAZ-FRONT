import { Component, computed, inject } from '@angular/core';
import { HttpClient } from '@angular/common/http';
import { ActivatedRoute } from '@angular/router';
import { FormControl, FormGroup, ReactiveFormsModule, Validators } from '@angular/forms';
import { injectMutation, injectQuery, QueryClient } from '@tanstack/angular-query';
import { lastValueFrom } from 'rxjs';
import { AuthService } from '../core/auth.service';
import { CourseDetail } from '../core/models';
import { DataTable, TableColumn, TableRow } from '../shared/data-table';

@Component({
  selector: 'app-course-page',
  imports: [ReactiveFormsModule, DataTable],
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
        <h2>Materiales</h2>
        <app-data-table caption="Materiales del curso" [columns]="materialColumns" [rows]="materialRows()" emptyText="No hay materiales." />
      </section>
      <section class="admin-board" style="margin-top: 1.2rem;">
        <h2>Anuncios</h2>
        <app-data-table caption="Anuncios del curso" [columns]="announcementColumns" [rows]="announcementRows()" emptyText="No hay anuncios." />
      </section>
      @if (canWrite()) {
        <form class="admin-board form-grid" style="margin-top: 1.2rem;" [formGroup]="materialForm" (ngSubmit)="addMaterial()">
          <h2>Publicar material</h2>
          <label>Título <input formControlName="title" /></label>
          <label>Descripción <textarea formControlName="description"></textarea></label>
          <label>Enlace <input formControlName="resourceUrl" /></label>
          <button type="submit" [disabled]="materialForm.invalid">Guardar material</button>
        </form>
        <form class="admin-board form-grid" style="margin-top: 1.2rem;" [formGroup]="announcementForm" (ngSubmit)="addAnnouncement()">
          <h2>Publicar anuncio</h2>
          <label>Título <input formControlName="title" /></label>
          <label>Contenido <textarea formControlName="body"></textarea></label>
          <button type="submit" [disabled]="announcementForm.invalid">Guardar anuncio</button>
        </form>
      }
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
  readonly courseId = this.route.snapshot.paramMap.get('id') ?? '';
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
      this.materialForm.reset({ title: '', description: '', resourceUrl: '' });
      await this.queryClient.invalidateQueries({ queryKey: ['admin-course', this.courseId] });
    },
  }));
  readonly announcementMutation = injectMutation(() => ({
    mutationFn: () => lastValueFrom(this.http.post(`/api/admin/academic/courses/${this.courseId}/announcements`, this.announcementForm.getRawValue())),
    onSuccess: async () => {
      this.announcementForm.reset({ title: '', body: '' });
      await this.queryClient.invalidateQueries({ queryKey: ['admin-course', this.courseId] });
    },
  }));

  canWrite(): boolean {
    return this.auth.hasAnyRole(['Admin', 'Super Admin', 'Profesor']);
  }

  addMaterial(): void {
    this.materialMutation.mutate();
  }

  addAnnouncement(): void {
    this.announcementMutation.mutate();
  }
}
