import { DatePipe } from '@angular/common';
import { Component, computed, inject, signal } from '@angular/core';
import { HttpClient } from '@angular/common/http';
import { ActivatedRoute } from '@angular/router';
import { DomSanitizer, SafeResourceUrl } from '@angular/platform-browser';
import { FormControl, FormGroup, ReactiveFormsModule, Validators } from '@angular/forms';
import { injectMutation, injectQuery, QueryClient } from '@tanstack/angular-query';
import { lastValueFrom } from 'rxjs';
import { AuthService } from '../core/auth.service';
import { AlertService } from '../core/alert.service';
import { CourseActivityItem, CourseAssessmentItem, CourseDetail, CourseResourceItem, CourseSectionItem } from '../core/models';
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
          <h2>Apartados</h2>
          @if (canWrite()) {
            <button type="button" class="btn-add" (click)="startSection()">
              <i class="fa-solid fa-plus" aria-hidden="true"></i>
              Agregar apartado
            </button>
          }
        </div>
        <p class="muted">Cada apartado agrupa videos, enlaces, archivos y páginas del curso.</p>
        @for (section of item.sections; track section.id) {
          <article class="course-topic">
            <header class="course-topic-head">
              <div>
                <h3>{{ section.title }}</h3>
                @if (section.summary) {
                  <p>{{ section.summary }}</p>
                }
              </div>
              @if (canWrite()) {
                <div class="toolbar-actions">
                  <button type="button" class="btn-secondary" (click)="startResource(section)">Agregar recurso</button>
                  <button type="button" class="btn-secondary" (click)="editSection(section)">Editar</button>
                  <button type="button" class="btn-secondary" (click)="deleteSection(section)">Eliminar</button>
                </div>
              }
            </header>
            <div class="campus-resource-grid">
              @for (resource of section.resources; track resource.id) {
                <article class="campus-resource-card">
                  <i [class]="resourceIcon(resource.kind)" aria-hidden="true"></i>
                  <div>
                    <p class="campus-announcement-date">{{ resourceLabel(resource.kind) }}</p>
                    <h3>{{ resource.title }}</h3>
                    <p>{{ resource.description }}</p>
                    @if (resource.kind === 'Page' && resource.body) {
                      <p>{{ resource.body }}</p>
                    }
                    @if (videoEmbed(resource); as embed) {
                      <iframe class="course-video" [src]="embed" title="{{ resource.title }}" allowfullscreen></iframe>
                    } @else if (resource.resourceUrl) {
                      <a [href]="resource.resourceUrl" target="_blank" rel="noopener">Abrir recurso</a>
                    }
                    @if (resource.fileName) {
                      <p class="muted">Archivo: {{ resource.fileName }}</p>
                    }
                    @if (canWrite()) {
                      <div class="toolbar-actions">
                        <button type="button" class="btn-secondary" (click)="editResource(resource)">Editar</button>
                        <button type="button" class="btn-secondary" (click)="deleteResource(resource)">Eliminar</button>
                      </div>
                    }
                  </div>
                </article>
              } @empty {
                <p>Este apartado todavía no tiene recursos.</p>
              }
            </div>
          </article>
        } @empty {
          <p>No hay apartados.</p>
        }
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
          <h2>Evaluaciones y talleres</h2>
          @if (canWrite()) {
            <button type="button" class="btn-add" (click)="startAssessment()">
              <i class="fa-solid fa-plus" aria-hidden="true"></i>
              Publicar evaluación o taller
            </button>
          }
        </div>
        <p class="muted">Las evaluaciones corresponden a los quices y los talleres a los parciales.</p>
        <div class="campus-announcement-list">
          @for (assessment of visibleAssessments(); track assessment.id) {
            <article class="campus-announcement">
              <div class="campus-announcement-icon">
                <i [class]="assessment.kind === 'Taller' ? 'fa-solid fa-file-pen' : 'fa-solid fa-clipboard-check'" aria-hidden="true"></i>
              </div>
              <div>
                <p class="campus-announcement-date">{{ assessmentLabel(assessment.kind) }} · {{ assessment.periodName }} {{ assessment.schoolYear }} · {{ assessment.dueAtUtc | date: 'd MMM y, h:mm a' }} · nota máxima {{ assessment.maxScore }}</p>
                <h3>{{ assessment.title }}</h3>
                <p>{{ assessment.description }}</p>
                @if (canWrite()) {
                  <div class="toolbar-actions">
                    <button type="button" class="btn-secondary" (click)="editAssessment(assessment)">Editar</button>
                    <button type="button" class="btn-secondary" (click)="deleteAssessment(assessment)">Eliminar</button>
                  </div>
                }
              </div>
            </article>
          } @empty {
            <p>No hay evaluaciones ni talleres en este periodo.</p>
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

      <app-modal [open]="sectionOpen()" [title]="editingSectionId() ? 'Editar apartado' : 'Agregar apartado'" (closed)="sectionOpen.set(false)">
        <form class="form-grid" [formGroup]="sectionForm" (ngSubmit)="saveSection()">
          <label>Título <input formControlName="title" /></label>
          <label>Resumen <textarea formControlName="summary"></textarea></label>
          <div class="toolbar-actions">
            <button type="submit" [disabled]="sectionForm.invalid">Guardar apartado</button>
            <button type="button" class="btn-secondary" (click)="sectionOpen.set(false)">Cancelar</button>
          </div>
        </form>
      </app-modal>

      <app-modal [open]="resourceOpen()" [title]="editingResourceId() ? 'Editar recurso' : 'Agregar recurso'" (closed)="resourceOpen.set(false)">
        <form class="form-grid" [formGroup]="resourceForm" (ngSubmit)="saveResource()">
          <label>Apartado
            <select formControlName="sectionId">
              @for (section of item.sections; track section.id) {
                <option [value]="section.id">{{ section.title }}</option>
              }
            </select>
          </label>
          <label>Tipo
            <select formControlName="kind">
              <option value="Video">Video</option>
              <option value="Link">Enlace</option>
              <option value="File">Archivo</option>
              <option value="Page">Página</option>
            </select>
          </label>
          <label>Título <input formControlName="title" /></label>
          <label>Descripción <textarea formControlName="description"></textarea></label>
          @if (resourceForm.controls.kind.value === 'Page') {
            <label>Contenido <textarea formControlName="body"></textarea></label>
          } @else {
            <label>Enlace <input formControlName="resourceUrl" /></label>
          }
          @if (resourceForm.controls.kind.value === 'File') {
            <p class="muted">El archivo puede quedar con un enlace por ahora. Cuando esté el almacenamiento, se usará la clave del archivo.</p>
            <label>Nombre del archivo <input formControlName="fileName" /></label>
            <label>Clave de almacenamiento <input formControlName="storageKey" /></label>
          }
          <div class="toolbar-actions">
            <button type="submit" [disabled]="resourceForm.invalid">Guardar recurso</button>
            <button type="button" class="btn-secondary" (click)="resourceOpen.set(false)">Cancelar</button>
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

      <app-modal [open]="assessmentOpen()" [title]="editingAssessmentId() ? 'Editar evaluación o taller' : 'Publicar evaluación o taller'" (closed)="assessmentOpen.set(false)">
        <form class="form-grid" [formGroup]="assessmentForm" (ngSubmit)="saveAssessment()">
          <label>Tipo
            <select formControlName="kind">
              <option value="Evaluacion">Evaluación</option>
              <option value="Taller">Taller</option>
            </select>
          </label>
          <label>Periodo
            <select formControlName="academicPeriodId">
              <option value="">Seleccione</option>
              @for (period of item.periods; track period.id) {
                <option [value]="period.id">{{ period.name }} {{ period.schoolYear }}</option>
              }
            </select>
          </label>
          <label>Apartado
            <select formControlName="sectionId">
              <option value="">Sin apartado</option>
              @for (section of item.sections; track section.id) {
                <option [value]="section.id">{{ section.title }}</option>
              }
            </select>
          </label>
          <label>Título <input formControlName="title" /></label>
          <label>Descripción <textarea formControlName="description"></textarea></label>
          <label>Fecha <input type="datetime-local" formControlName="dueAtLocal" /></label>
          <label>Nota máxima <input type="number" min="0.1" step="0.1" formControlName="maxScore" /></label>
          <div class="toolbar-actions">
            <button type="submit" [disabled]="assessmentForm.invalid">Guardar</button>
            <button type="button" class="btn-secondary" (click)="assessmentOpen.set(false)">Cancelar</button>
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
  private readonly sanitizer = inject(DomSanitizer);
  readonly courseId = this.route.snapshot.paramMap.get('id') ?? '';
  readonly announcementOpen = signal(false);
  readonly activityOpen = signal(false);
  readonly sectionOpen = signal(false);
  readonly resourceOpen = signal(false);
  readonly assessmentOpen = signal(false);
  readonly editingActivityId = signal<string | null>(null);
  readonly editingSectionId = signal<string | null>(null);
  readonly editingResourceId = signal<string | null>(null);
  readonly editingAssessmentId = signal<string | null>(null);
  readonly periodId = signal('');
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
  readonly sectionForm = new FormGroup({
    title: new FormControl('', { nonNullable: true, validators: [Validators.required] }),
    summary: new FormControl('', { nonNullable: true }),
    sortOrder: new FormControl(0, { nonNullable: true }),
  });
  readonly resourceForm = new FormGroup({
    sectionId: new FormControl('', { nonNullable: true, validators: [Validators.required] }),
    kind: new FormControl('Link', { nonNullable: true, validators: [Validators.required] }),
    title: new FormControl('', { nonNullable: true, validators: [Validators.required] }),
    description: new FormControl('', { nonNullable: true, validators: [Validators.required] }),
    resourceUrl: new FormControl('', { nonNullable: true }),
    body: new FormControl('', { nonNullable: true }),
    fileName: new FormControl('', { nonNullable: true }),
    storageKey: new FormControl('', { nonNullable: true }),
  });
  readonly assessmentForm = new FormGroup({
    kind: new FormControl('Evaluacion', { nonNullable: true, validators: [Validators.required] }),
    academicPeriodId: new FormControl('', { nonNullable: true, validators: [Validators.required] }),
    sectionId: new FormControl('', { nonNullable: true }),
    title: new FormControl('', { nonNullable: true, validators: [Validators.required] }),
    description: new FormControl('', { nonNullable: true, validators: [Validators.required] }),
    dueAtLocal: new FormControl('', { nonNullable: true, validators: [Validators.required] }),
    maxScore: new FormControl(5, { nonNullable: true, validators: [Validators.required, Validators.min(0.1)] }),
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
  readonly visibleAssessments = computed(() => {
    const assessments = this.courseQuery.data()?.assessments ?? [];
    const periodId = this.periodId();
    return periodId ? assessments.filter((item) => item.academicPeriodId === periodId) : assessments;
  });
  readonly announcementMutation = injectMutation(() => ({
    mutationFn: () => lastValueFrom(this.http.post(`/api/admin/academic/courses/${this.courseId}/announcements`, this.announcementForm.getRawValue())),
    onSuccess: async () => {
      this.announcementOpen.set(false);
      this.announcementForm.reset({ title: '', body: '' });
      await this.refreshCourse();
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
      await this.refreshCourse();
      await this.queryClient.invalidateQueries({ queryKey: ['academic-calendar'] });
      await this.alerts.success('La actividad quedó guardada.');
    },
    onError: async (error: unknown) => {
      const message = (error as { error?: { message?: string } })?.error?.message;
      await this.alerts.error(message || 'No fue posible guardar la actividad.');
    },
  }));
  readonly sectionMutation = injectMutation(() => ({
    mutationFn: () => {
      const raw = this.sectionForm.getRawValue();
      const id = this.editingSectionId();
      return id
        ? lastValueFrom(this.http.put(`/api/admin/academic/courses/${this.courseId}/sections/${id}`, raw))
        : lastValueFrom(this.http.post(`/api/admin/academic/courses/${this.courseId}/sections`, raw));
    },
    onSuccess: async () => {
      this.sectionOpen.set(false);
      await this.refreshCourse();
      await this.alerts.success('El apartado quedó guardado.');
    },
    onError: async (error: unknown) => {
      const message = (error as { error?: { message?: string } })?.error?.message;
      await this.alerts.error(message || 'No fue posible guardar el apartado.');
    },
  }));
  readonly resourceMutation = injectMutation(() => ({
    mutationFn: () => {
      const raw = this.resourceForm.getRawValue();
      const body = {
        title: raw.title,
        description: raw.description,
        resourceUrl: raw.resourceUrl,
        sectionId: raw.sectionId,
        kind: raw.kind,
        storageProvider: raw.storageKey ? 'Blob' : raw.kind === 'Page' ? 'None' : 'External',
        storageKey: raw.storageKey || null,
        fileName: raw.fileName || null,
        contentType: null,
        body: raw.body,
      };
      const id = this.editingResourceId();
      return id
        ? lastValueFrom(this.http.put(`/api/admin/academic/courses/${this.courseId}/materials/${id}`, body))
        : lastValueFrom(this.http.post(`/api/admin/academic/courses/${this.courseId}/materials`, body));
    },
    onSuccess: async () => {
      this.resourceOpen.set(false);
      await this.refreshCourse();
      await this.alerts.success('El recurso quedó guardado.');
    },
    onError: async (error: unknown) => {
      const message = (error as { error?: { message?: string } })?.error?.message;
      await this.alerts.error(message || 'No fue posible guardar el recurso.');
    },
  }));
  readonly assessmentMutation = injectMutation(() => ({
    mutationFn: () => {
      const raw = this.assessmentForm.getRawValue();
      const body = {
        academicPeriodId: raw.academicPeriodId,
        sectionId: raw.sectionId || null,
        kind: raw.kind,
        title: raw.title,
        description: raw.description,
        dueAtUtc: new Date(raw.dueAtLocal).toISOString(),
        maxScore: Number(raw.maxScore),
      };
      const id = this.editingAssessmentId();
      return id
        ? lastValueFrom(this.http.put(`/api/admin/academic/courses/${this.courseId}/assessments/${id}`, body))
        : lastValueFrom(this.http.post(`/api/admin/academic/courses/${this.courseId}/assessments`, body));
    },
    onSuccess: async () => {
      this.assessmentOpen.set(false);
      await this.refreshCourse();
      await this.queryClient.invalidateQueries({ queryKey: ['academic-calendar'] });
      await this.alerts.success('La evaluación o el taller quedó guardado.');
    },
    onError: async (error: unknown) => {
      const message = (error as { error?: { message?: string } })?.error?.message;
      await this.alerts.error(message || 'No fue posible guardar la evaluación o el taller.');
    },
  }));

  canWrite(): boolean {
    return this.auth.hasAnyRole(['Coordinador', 'Rector', 'Profesor']);
  }

  setPeriod(event: Event): void {
    this.periodId.set((event.target as HTMLSelectElement).value);
  }

  resourceLabel(kind: string): string {
    if (kind === 'Video') {
      return 'Video';
    }
    if (kind === 'File') {
      return 'Archivo';
    }
    if (kind === 'Page') {
      return 'Página';
    }
    return 'Enlace';
  }

  resourceIcon(kind: string): string {
    if (kind === 'Video') {
      return 'fa-solid fa-circle-play';
    }
    if (kind === 'File') {
      return 'fa-solid fa-file-arrow-down';
    }
    if (kind === 'Page') {
      return 'fa-solid fa-file-lines';
    }
    return 'fa-solid fa-link';
  }

  assessmentLabel(kind: string): string {
    return kind === 'Taller' ? 'Taller' : 'Evaluación';
  }

  videoEmbed(resource: CourseResourceItem): SafeResourceUrl | null {
    if (resource.kind !== 'Video' || !resource.resourceUrl) {
      return null;
    }
    const embed = this.toEmbedUrl(resource.resourceUrl);
    return embed ? this.sanitizer.bypassSecurityTrustResourceUrl(embed) : null;
  }

  startSection(): void {
    this.editingSectionId.set(null);
    this.sectionForm.reset({ title: '', summary: '', sortOrder: (this.courseQuery.data()?.sections.length ?? 0) + 1 });
    this.sectionOpen.set(true);
  }

  editSection(section: CourseSectionItem): void {
    this.editingSectionId.set(section.id);
    this.sectionForm.setValue({ title: section.title, summary: section.summary, sortOrder: section.sortOrder });
    this.sectionOpen.set(true);
  }

  async deleteSection(section: CourseSectionItem): Promise<void> {
    const confirmed = await this.alerts.confirmDelete('El apartado se eliminará y sus recursos pasarán a otro apartado.');
    if (!confirmed) {
      return;
    }
    try {
      await lastValueFrom(this.http.delete(`/api/admin/academic/courses/${this.courseId}/sections/${section.id}`));
      await this.refreshCourse();
      await this.alerts.success('El apartado quedó eliminado.');
    } catch (error: unknown) {
      const message = (error as { error?: { message?: string } })?.error?.message;
      await this.alerts.error(message || 'No fue posible eliminar el apartado.');
    }
  }

  startResource(section: CourseSectionItem): void {
    this.editingResourceId.set(null);
    this.resourceForm.reset({
      sectionId: section.id,
      kind: 'Link',
      title: '',
      description: '',
      resourceUrl: '',
      body: '',
      fileName: '',
      storageKey: '',
    });
    this.resourceOpen.set(true);
  }

  editResource(resource: CourseResourceItem): void {
    this.editingResourceId.set(resource.id);
    this.resourceForm.setValue({
      sectionId: resource.sectionId ?? '',
      kind: resource.kind || 'Link',
      title: resource.title,
      description: resource.description,
      resourceUrl: resource.resourceUrl,
      body: resource.body ?? '',
      fileName: resource.fileName ?? '',
      storageKey: resource.storageKey ?? '',
    });
    this.resourceOpen.set(true);
  }

  async deleteResource(resource: CourseResourceItem): Promise<void> {
    const confirmed = await this.alerts.confirmDelete('El recurso se eliminará.');
    if (!confirmed) {
      return;
    }
    await lastValueFrom(this.http.delete(`/api/admin/academic/courses/${this.courseId}/materials/${resource.id}`));
    await this.refreshCourse();
    await this.alerts.success('El recurso quedó eliminado.');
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
    await this.refreshCourse();
    await this.queryClient.invalidateQueries({ queryKey: ['academic-calendar'] });
    await this.alerts.success('La actividad quedó eliminada.');
  }

  startAssessment(): void {
    this.editingAssessmentId.set(null);
    const current = (this.courseQuery.data()?.periods ?? []).find((period) => period.isCurrent);
    this.assessmentForm.reset({
      kind: 'Evaluacion',
      academicPeriodId: current?.id ?? '',
      sectionId: this.courseQuery.data()?.sections[0]?.id ?? '',
      title: '',
      description: '',
      dueAtLocal: '',
      maxScore: 5,
    });
    this.assessmentOpen.set(true);
  }

  editAssessment(assessment: CourseAssessmentItem): void {
    this.editingAssessmentId.set(assessment.id);
    this.assessmentForm.setValue({
      kind: assessment.kind,
      academicPeriodId: assessment.academicPeriodId,
      sectionId: assessment.sectionId ?? '',
      title: assessment.title,
      description: assessment.description,
      dueAtLocal: this.toLocalInput(assessment.dueAtUtc),
      maxScore: assessment.maxScore,
    });
    this.assessmentOpen.set(true);
  }

  async deleteAssessment(assessment: CourseAssessmentItem): Promise<void> {
    const confirmed = await this.alerts.confirmDelete('La evaluación o el taller se eliminará.');
    if (!confirmed) {
      return;
    }
    await lastValueFrom(this.http.delete(`/api/admin/academic/courses/${this.courseId}/assessments/${assessment.id}`));
    await this.refreshCourse();
    await this.queryClient.invalidateQueries({ queryKey: ['academic-calendar'] });
    await this.alerts.success('La evaluación o el taller quedó eliminado.');
  }

  addAnnouncement(): void {
    this.announcementMutation.mutate();
  }

  saveActivity(): void {
    this.activityMutation.mutate();
  }

  saveSection(): void {
    this.sectionMutation.mutate();
  }

  saveResource(): void {
    this.resourceMutation.mutate();
  }

  saveAssessment(): void {
    this.assessmentMutation.mutate();
  }

  private async refreshCourse(): Promise<void> {
    await this.queryClient.invalidateQueries({ queryKey: ['admin-course', this.courseId] });
  }

  private toLocalInput(value: string): string {
    const date = new Date(value);
    const offset = date.getTimezoneOffset() * 60000;
    return new Date(date.getTime() - offset).toISOString().slice(0, 16);
  }

  private toEmbedUrl(url: string): string | null {
    try {
      const parsed = new URL(url);
      if (parsed.hostname.includes('youtu.be')) {
        return `https://www.youtube.com/embed/${parsed.pathname.replace('/', '')}`;
      }
      if (parsed.hostname.includes('youtube.com')) {
        const id = parsed.searchParams.get('v');
        return id ? `https://www.youtube.com/embed/${id}` : null;
      }
      if (parsed.hostname.includes('vimeo.com')) {
        const id = parsed.pathname.split('/').filter(Boolean).pop();
        return id ? `https://player.vimeo.com/video/${id}` : null;
      }
      return null;
    } catch {
      return null;
    }
  }
}
