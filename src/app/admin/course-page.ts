import { DatePipe } from '@angular/common';
import { Component, computed, inject, signal } from '@angular/core';
import { HttpClient } from '@angular/common/http';
import { ActivatedRoute } from '@angular/router';
import { FormControl, FormGroup, ReactiveFormsModule, Validators } from '@angular/forms';
import { injectMutation, injectQuery, QueryClient } from '@tanstack/angular-query';
import { lastValueFrom } from 'rxjs';
import { AuthService } from '../core/auth.service';
import { AlertService } from '../core/alert.service';
import { CourseActivityItem, CourseDetail } from '../core/models';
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
          <h2>Actividades por periodo</h2>
          @if (canWrite()) {
            <button type="button" class="btn-add" (click)="startActivity()">
              <i class="fa-solid fa-plus" aria-hidden="true"></i>
              Publicar actividad
            </button>
          }
        </div>
        <label class="calendar-filter">
          Periodo
          <select [value]="periodId()" (change)="setPeriod($event)">
            <option value="">Todos los periodos</option>
            @for (period of item.periods; track period.id) {
              <option [value]="period.id">{{ period.name }} {{ period.schoolYear }}</option>
            }
          </select>
        </label>
        <div class="campus-announcement-list">
          @for (activity of visibleActivities(); track activity.id) {
            <article class="campus-announcement">
              <div class="campus-announcement-icon">
                <i class="fa-solid fa-clipboard-list" aria-hidden="true"></i>
              </div>
              <div>
                <p class="campus-announcement-date">{{ activity.periodName }} {{ activity.schoolYear }} · entrega {{ activity.dueAtUtc | date: 'd MMM y, h:mm a' }}</p>
                <h3>{{ activity.title }}</h3>
                <p>{{ activity.description }}</p>
                @if (canWrite()) {
                  <div class="toolbar-actions">
                    <button type="button" class="btn-secondary" (click)="editActivity(activity)">Editar</button>
                    <button type="button" class="btn-secondary" (click)="deleteActivity(activity)">Eliminar</button>
                  </div>
                }
              </div>
            </article>
          } @empty {
            <p>No hay actividades en este periodo.</p>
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
        <p class="muted">Los anuncios son generales del curso y no dependen del periodo.</p>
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
      <app-modal [open]="activityOpen()" [title]="editingActivityId() ? 'Editar actividad' : 'Publicar actividad'" (closed)="activityOpen.set(false)">
        <form class="form-grid" [formGroup]="activityForm" (ngSubmit)="saveActivity()">
          <label>Periodo
            <select formControlName="academicPeriodId">
              <option value="">Seleccione</option>
              @for (period of item.periods; track period.id) {
                <option [value]="period.id">{{ period.name }} {{ period.schoolYear }}</option>
              }
            </select>
          </label>
          <label>Título <input formControlName="title" /></label>
          <label>Descripción <textarea formControlName="description"></textarea></label>
          <label>Fecha de entrega <input type="datetime-local" formControlName="dueAtLocal" /></label>
          <div class="toolbar-actions">
            <button type="submit" [disabled]="activityForm.invalid">Guardar actividad</button>
            <button type="button" class="btn-secondary" (click)="activityOpen.set(false)">Cancelar</button>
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
  readonly activityOpen = signal(false);
  readonly editingActivityId = signal<string | null>(null);
  readonly periodId = signal('');
  readonly materialForm = new FormGroup({
    title: new FormControl('', { nonNullable: true, validators: [Validators.required] }),
    description: new FormControl('', { nonNullable: true, validators: [Validators.required] }),
    resourceUrl: new FormControl('', { nonNullable: true }),
  });
  readonly announcementForm = new FormGroup({
    title: new FormControl('', { nonNullable: true, validators: [Validators.required] }),
    body: new FormControl('', { nonNullable: true, validators: [Validators.required] }),
  });
  readonly activityForm = new FormGroup({
    academicPeriodId: new FormControl('', { nonNullable: true, validators: [Validators.required] }),
    title: new FormControl('', { nonNullable: true, validators: [Validators.required] }),
    description: new FormControl('', { nonNullable: true, validators: [Validators.required] }),
    dueAtLocal: new FormControl('', { nonNullable: true, validators: [Validators.required] }),
  });
  readonly courseQuery = injectQuery(() => ({
    queryKey: ['admin-course', this.courseId],
    queryFn: () => lastValueFrom(this.http.get<CourseDetail>(`/api/admin/academic/courses/${this.courseId}`)),
  }));
  readonly visibleActivities = computed(() => {
    const activities = this.courseQuery.data()?.activities ?? [];
    const periodId = this.periodId();
    return periodId ? activities.filter((item) => item.academicPeriodId === periodId) : activities;
  });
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
  readonly activityMutation = injectMutation(() => ({
    mutationFn: () => {
      const raw = this.activityForm.getRawValue();
      const body = {
        academicPeriodId: raw.academicPeriodId,
        title: raw.title,
        description: raw.description,
        dueAtUtc: new Date(raw.dueAtLocal).toISOString(),
      };
      const id = this.editingActivityId();
      return id
        ? lastValueFrom(this.http.put(`/api/admin/academic/courses/${this.courseId}/activities/${id}`, body))
        : lastValueFrom(this.http.post(`/api/admin/academic/courses/${this.courseId}/activities`, body));
    },
    onSuccess: async () => {
      this.activityOpen.set(false);
      await this.queryClient.invalidateQueries({ queryKey: ['admin-course', this.courseId] });
      await this.queryClient.invalidateQueries({ queryKey: ['academic-calendar'] });
      await this.alerts.success('La actividad quedó guardada.');
    },
    onError: async (error: unknown) => {
      const message = (error as { error?: { message?: string } })?.error?.message;
      await this.alerts.error(message || 'No fue posible guardar la actividad.');
    },
  }));

  canWrite(): boolean {
    return this.auth.hasAnyRole(['Coordinador', 'Rector', 'Profesor']);
  }

  setPeriod(event: Event): void {
    this.periodId.set((event.target as HTMLSelectElement).value);
  }

  startActivity(): void {
    this.editingActivityId.set(null);
    const current = (this.courseQuery.data()?.periods ?? []).find((period) => period.isCurrent);
    this.activityForm.reset({
      academicPeriodId: current?.id ?? '',
      title: '',
      description: '',
      dueAtLocal: '',
    });
    this.activityOpen.set(true);
  }

  editActivity(activity: CourseActivityItem): void {
    this.editingActivityId.set(activity.id);
    this.activityForm.setValue({
      academicPeriodId: activity.academicPeriodId,
      title: activity.title,
      description: activity.description,
      dueAtLocal: this.toLocalInput(activity.dueAtUtc),
    });
    this.activityOpen.set(true);
  }

  async deleteActivity(activity: CourseActivityItem): Promise<void> {
    const confirmed = await this.alerts.confirmDelete('La actividad se eliminará.');
    if (!confirmed) {
      return;
    }
    await lastValueFrom(this.http.delete(`/api/admin/academic/courses/${this.courseId}/activities/${activity.id}`));
    await this.queryClient.invalidateQueries({ queryKey: ['admin-course', this.courseId] });
    await this.queryClient.invalidateQueries({ queryKey: ['academic-calendar'] });
    await this.alerts.success('La actividad quedó eliminada.');
  }

  addMaterial(): void {
    this.materialMutation.mutate();
  }

  addAnnouncement(): void {
    this.announcementMutation.mutate();
  }

  saveActivity(): void {
    this.activityMutation.mutate();
  }

  private toLocalInput(value: string): string {
    const date = new Date(value);
    const offset = date.getTimezoneOffset() * 60000;
    return new Date(date.getTime() - offset).toISOString().slice(0, 16);
  }
}
