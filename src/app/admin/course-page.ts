import { DatePipe } from '@angular/common';
import { Component, inject, signal } from '@angular/core';
import { HttpClient } from '@angular/common/http';
import { ActivatedRoute } from '@angular/router';
import { FormControl, FormGroup, ReactiveFormsModule, Validators } from '@angular/forms';
import { injectMutation, injectQuery, QueryClient } from '@tanstack/angular-query';
import { lastValueFrom } from 'rxjs';
import { AuthService } from '../core/auth.service';
import { AlertService } from '../core/alert.service';
import { CourseDetail } from '../core/models';
import { AppModal } from '../shared/app-modal';

@Component({
  selector: 'app-course-page',
  imports: [ReactiveFormsModule, AppModal, DatePipe],
  template: `
    @if (courseQuery.isError()) {
      <p class="alert">No tiene permiso para ver este curso o el curso no existe.</p>
    } @else if (courseQuery.data(); as item) {
      <header class="campus-course-hero">
        <p class="eyebrow">Curso</p>
        <h1>{{ item.title }}</h1>
        <p>{{ item.groupName }} · {{ item.teacherName }}</p>
        <p>{{ item.summary }}</p>
      </header>
      <section class="campus-course-section">
        <div class="admin-toolbar">
          <h2>Materiales</h2>
          @if (canWrite()) {
            <button type="button" class="btn-add" (click)="materialOpen.set(true)">
              <i class="fa-solid fa-plus" aria-hidden="true"></i>
              Publicar material
            </button>
          }
        </div>
        <div class="campus-resource-grid">
          @for (material of item.materials; track material.id) {
            <article class="campus-resource-card">
              <i class="fa-solid fa-folder-open" aria-hidden="true"></i>
              <div>
                <h3>{{ material.title }}</h3>
                <p>{{ material.description }}</p>
                @if (material.resourceUrl) {
                  <a [href]="material.resourceUrl" target="_blank" rel="noopener">Abrir recurso</a>
                }
              </div>
            </article>
          } @empty {
            <p>No hay materiales.</p>
          }
        </div>
      </section>
      <section class="campus-course-section">
        <div class="admin-toolbar">
          <h2>Anuncios</h2>
          @if (canWrite()) {
            <button type="button" class="btn-add" (click)="announcementOpen.set(true)">
              <i class="fa-solid fa-bullhorn" aria-hidden="true"></i>
              Publicar anuncio
            </button>
          }
        </div>
        <div class="campus-announcement-list">
          @for (announcement of item.announcements; track announcement.id) {
            <article class="campus-announcement">
              <div class="campus-announcement-icon">
                <i class="fa-solid fa-bullhorn" aria-hidden="true"></i>
              </div>
              <div>
                <p class="campus-announcement-date">{{ announcement.publishedAtUtc | date: 'd MMM y, h:mm a' }}</p>
                <h3>{{ announcement.title }}</h3>
                <p>{{ announcement.body }}</p>
              </div>
            </article>
          } @empty {
            <p>No hay anuncios.</p>
          }
        </div>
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
