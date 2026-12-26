import { DatePipe } from '@angular/common';
import { Component, computed, inject, signal } from '@angular/core';
import { HttpClient } from '@angular/common/http';
import { ActivatedRoute, Router, RouterLink } from '@angular/router';
import { DomSanitizer, SafeResourceUrl } from '@angular/platform-browser';
import { FormControl, FormGroup, ReactiveFormsModule, Validators } from '@angular/forms';
import { injectMutation, injectQuery, QueryClient } from '@tanstack/angular-query';
import { lastValueFrom } from 'rxjs';
import { AuthService } from '../core/auth.service';
import { AlertService } from '../core/alert.service';
import {
  CourseActivityItem,
  CourseAssessmentItem,
  CourseDetail,
  CourseForumPostItem,
  CourseResourceItem,
  CourseSectionItem,
} from '../core/models';
import { AppModal } from '../shared/app-modal';

@Component({
  selector: 'app-course-page',
  imports: [ReactiveFormsModule, AppModal, DatePipe, RouterLink],
  template: `
    @if (courseQuery.isError()) {
      <p class="alert">No tiene permiso para ver este curso o el curso no existe.</p>
    } @else if (courseQuery.data(); as item) {
      <nav class="course-crumb" aria-label="Ruta del curso">
        <a [routerLink]="homeLink()">Inicio</a>
        <span>›</span>
        <a [routerLink]="coursesLink()">Mis cursos</a>
        <span>›</span>
        <span>{{ item.title }}</span>
      </nav>

      <header class="campus-course-hero">
        <p class="eyebrow">Curso</p>
        <h1>{{ item.title }}</h1>
        <p>{{ item.groupName }} · {{ item.teacherName }}</p>
        <p>{{ item.summary }}</p>
      </header>

      <div class="course-workspace">
        <div class="course-main">
          <section class="campus-course-section" id="material">
            <div class="admin-toolbar">
              <div>
                <h2>Material</h2>
                <p class="muted">Material general de la materia: videos, archivos, enlaces y páginas.</p>
              </div>
              @if (canWrite() && materialSection(item); as section) {
                <button type="button" class="btn-add" (click)="startResource(section)">
                  <i class="fa-solid fa-plus" aria-hidden="true"></i>
                  Agregar recurso
                </button>
              }
            </div>
            @if (canWrite() && materialSection(item); as section) {
              <button type="button" class="btn-secondary" (click)="editSection(section)">Editar material</button>
            }
            <div class="campus-resource-grid">
              @for (resource of materialSection(item)?.resources ?? []; track resource.id) {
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
                <p>Este material todavía no tiene recursos.</p>
              }
            </div>
          </section>

          <section class="campus-course-section" id="announcements">
            <div class="admin-toolbar">
              <div>
                <h2>Anuncios</h2>
                <p class="muted">Los anuncios son generales del curso y no dependen del periodo.</p>
              </div>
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

          <section class="campus-course-section" id="forum">
            <div class="admin-toolbar">
              <div>
                <h2>Foro</h2>
                <p class="muted">Espacio de conversación de esta materia.</p>
              </div>
            </div>
            <form class="form-grid course-forum-form" [formGroup]="forumForm" (ngSubmit)="publishForum()">
              <label>Título <input formControlName="title" /></label>
              <label>Mensaje <textarea formControlName="body"></textarea></label>
              <div class="toolbar-actions">
                <button type="submit" [disabled]="forumForm.invalid">Publicar en el foro</button>
              </div>
            </form>
            <div class="course-forum-list">
              @for (post of rootPosts(item); track post.id) {
                <article class="course-forum-post">
                  <p class="campus-announcement-date">{{ post.authorName }} · {{ post.createdAtUtc | date: 'd MMM y, h:mm a' }}</p>
                  <h3>{{ post.title }}</h3>
                  <p>{{ post.body }}</p>
                  @for (reply of repliesOf(item, post.id); track reply.id) {
                    <article class="course-forum-reply">
                      <p class="campus-announcement-date">{{ reply.authorName }} · {{ reply.createdAtUtc | date: 'd MMM y, h:mm a' }}</p>
                      <p>{{ reply.body }}</p>
                    </article>
                  }
                  <form class="form-grid" [formGroup]="replyForm" (ngSubmit)="publishReply(post)">
                    <label>Responder <textarea formControlName="body"></textarea></label>
                    <button type="submit" class="btn-secondary" [disabled]="replyForm.invalid">Responder</button>
                  </form>
                </article>
              } @empty {
                <p>Todavía no hay mensajes en el foro.</p>
              }
            </div>
          </section>

          <div class="course-year-bar">
            <label>
              Año lectivo
              <select [value]="selectedYear() || currentSchoolYear(item)" (change)="setYear($event)">
                @for (year of schoolYears(item); track year) {
                  <option [value]="year">{{ year }}</option>
                }
              </select>
            </label>
          </div>
          @for (period of visiblePeriods(item); track period.id) {
            <section class="campus-course-section course-period" [id]="'period-' + period.id">
              <div class="admin-toolbar">
                <div>
                  <h2>{{ period.name }} {{ period.schoolYear }}</h2>
                  <p class="muted">Del {{ period.startsOn }} al {{ period.endsOn }}</p>
                </div>
                @if (canWrite()) {
                  <button type="button" class="btn-add" (click)="startUnit(period.id)">
                    <i class="fa-solid fa-plus" aria-hidden="true"></i>
                    Agregar unidad
                  </button>
                }
              </div>
              @for (section of periodUnits(item, period.id); track section.id) {
                <article class="course-topic" [id]="'unit-' + section.id">
                  <div class="admin-toolbar">
                    <div>
                      <h3>{{ section.title }}</h3>
                      <p>{{ section.summary }}</p>
                    </div>
                    @if (canWrite()) {
                      <div class="toolbar-actions">
                        <button type="button" class="btn-secondary" (click)="editSection(section)">Editar unidad</button>
                        <button type="button" class="btn-secondary" (click)="deleteSection(section)">Eliminar unidad</button>
                        <button type="button" class="btn-add" (click)="startResource(section)">
                          <i class="fa-solid fa-plus" aria-hidden="true"></i>
                          Agregar recurso
                        </button>
                      </div>
                    }
                  </div>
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
                  <p>Esta unidad todavía no tiene videos, archivos ni enlaces.</p>
                }
              </div>

              <div class="admin-toolbar course-unit-block">
                <h3>Actividades</h3>
                @if (canWrite()) {
                  <button type="button" class="btn-add" (click)="startActivity(section)">
                    <i class="fa-solid fa-plus" aria-hidden="true"></i>
                    Publicar actividad
                  </button>
                }
              </div>
              <div class="campus-announcement-list">
                @for (activity of unitActivities(item, section); track activity.id) {
                  <article class="campus-announcement">
                    <div class="campus-announcement-icon">
                      <i class="fa-solid fa-clipboard-list" aria-hidden="true"></i>
                    </div>
                    <div>
                      <p class="campus-announcement-date">Entrega {{ activity.dueAtUtc | date: 'd MMM y, h:mm a' }}</p>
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
                  <p>No hay actividades en esta unidad.</p>
                }
              </div>

              <div class="admin-toolbar course-unit-block">
                <div>
                  <h3>Evaluaciones y talleres</h3>
                  <p class="muted">Cada evaluación se programa con preguntas de opción múltiple, archivo o respuesta libre.</p>
                </div>
                @if (canWrite()) {
                  <button type="button" class="btn-add" (click)="startAssessment(section)">
                    <i class="fa-solid fa-plus" aria-hidden="true"></i>
                    Publicar evaluación o taller
                  </button>
                }
              </div>
              <div class="campus-announcement-list">
                @for (assessment of unitAssessments(item, section); track assessment.id) {
                  <article class="campus-announcement">
                    <div class="campus-announcement-icon">
                      <i [class]="assessment.kind === 'Taller' ? 'fa-solid fa-file-pen' : 'fa-solid fa-clipboard-check'" aria-hidden="true"></i>
                    </div>
                    <div>
                      <p class="campus-announcement-date">{{ assessmentLabel(assessment.kind) }} · abre {{ assessment.opensAtUtc | date: 'd MMM y, h:mm a' }} · cierra {{ assessment.dueAtUtc | date: 'd MMM y, h:mm a' }} · nota máxima {{ assessment.maxScore }}</p>
                      <h3>{{ assessment.title }}</h3>
                      <p>{{ assessment.description }}</p>
                      <div class="toolbar-actions">
                        <a class="btn" [routerLink]="assessmentLink(assessment.id)">Abrir evaluación</a>
                        @if (canWrite()) {
                          <button type="button" class="btn-secondary" (click)="editAssessment(assessment)">Editar</button>
                          <button type="button" class="btn-secondary" (click)="deleteAssessment(assessment)">Eliminar</button>
                        }
                      </div>
                    </div>
                  </article>
                } @empty {
                  <p>No hay evaluaciones ni talleres en esta unidad.</p>
                }
              </div>
                </article>
              } @empty {
                <p>Este periodo todavía no tiene unidades.</p>
              }
            </section>
          } @empty {
            <section class="campus-course-section">
              <p>No hay periodos creados para el año {{ selectedYear() || currentSchoolYear(item) }}.</p>
            </section>
          }
        </div>

        <aside class="course-sidebar">
          <section>
            <h2>Otros accesos</h2>
            <button type="button" (click)="scrollTo('material')"><i class="fa-solid fa-folder-open" aria-hidden="true"></i> Material</button>
            <button type="button" (click)="scrollTo('announcements')"><i class="fa-solid fa-bullhorn" aria-hidden="true"></i> Anuncios</button>
            <button type="button" (click)="scrollTo('forum')"><i class="fa-solid fa-comments" aria-hidden="true"></i> Foro</button>
            @for (period of visiblePeriods(item); track period.id) {
              <button type="button" (click)="scrollTo('period-' + period.id)"><i class="fa-solid fa-layer-group" aria-hidden="true"></i> {{ period.name }} {{ period.schoolYear }}</button>
            }
          </section>
          <section>
            <h2>Tu profesor</h2>
            <p class="course-teacher">
              <i class="fa-solid fa-chalkboard-user" aria-hidden="true"></i>
              {{ item.teacherName }}
            </p>
          </section>
        </aside>
      </div>

      <app-modal [open]="sectionOpen()" [title]="editingSectionId() ? 'Editar unidad o material' : 'Agregar unidad'" (closed)="sectionOpen.set(false)">
        <form class="form-grid" [formGroup]="sectionForm" (ngSubmit)="saveSection()">
          <label>Título <input formControlName="title" /></label>
          <label>Resumen <textarea formControlName="summary"></textarea></label>
          <div class="toolbar-actions">
            <button type="submit" [disabled]="sectionForm.invalid">Guardar</button>
            <button type="button" class="btn-secondary" (click)="sectionOpen.set(false)">Cancelar</button>
          </div>
        </form>
      </app-modal>

      <app-modal [open]="resourceOpen()" [title]="editingResourceId() ? 'Editar recurso' : 'Agregar recurso'" (closed)="resourceOpen.set(false)">
        <form class="form-grid" [formGroup]="resourceForm" (ngSubmit)="saveResource()">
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
          <label>Título <input formControlName="title" /></label>
          <label>Descripción <textarea formControlName="description"></textarea></label>
          <label>Apertura <input type="datetime-local" formControlName="opensAtLocal" /></label>
          <label>Cierre <input type="datetime-local" formControlName="dueAtLocal" /></label>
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
  private readonly router = inject(Router);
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
  readonly selectedYear = signal(0);
  readonly creatingPeriodId = signal<string | null>(null);
  readonly announcementForm = new FormGroup({
    title: new FormControl('', { nonNullable: true, validators: [Validators.required] }),
    body: new FormControl('', { nonNullable: true, validators: [Validators.required] }),
  });
  readonly forumForm = new FormGroup({
    title: new FormControl('', { nonNullable: true, validators: [Validators.required] }),
    body: new FormControl('', { nonNullable: true, validators: [Validators.required] }),
  });
  readonly replyForm = new FormGroup({
    body: new FormControl('', { nonNullable: true, validators: [Validators.required] }),
  });
  readonly activityForm = new FormGroup({
    academicPeriodId: new FormControl('', { nonNullable: true, validators: [Validators.required] }),
    sectionId: new FormControl('', { nonNullable: true, validators: [Validators.required] }),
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
    opensAtLocal: new FormControl('', { nonNullable: true, validators: [Validators.required] }),
    dueAtLocal: new FormControl('', { nonNullable: true, validators: [Validators.required] }),
    maxScore: new FormControl(5, { nonNullable: true, validators: [Validators.required, Validators.min(0.1)] }),
  });
  readonly courseQuery = injectQuery(() => ({
    queryKey: ['admin-course', this.courseId],
    queryFn: () => lastValueFrom(this.http.get<CourseDetail>(`/api/admin/academic/courses/${this.courseId}`)),
  }));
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
  readonly forumMutation = injectMutation(() => ({
    mutationFn: (body: { title: string; body: string; parentPostId: string | null }) =>
      lastValueFrom(this.http.post(`/api/admin/academic/courses/${this.courseId}/forum`, body)),
    onSuccess: async () => {
      this.forumForm.reset({ title: '', body: '' });
      this.replyForm.reset({ body: '' });
      await this.refreshCourse();
      await this.alerts.success('El mensaje quedó publicado en el foro.');
    },
    onError: async (error: unknown) => {
      const message = (error as { error?: { message?: string } })?.error?.message;
      await this.alerts.error(message || 'No fue posible publicar en el foro.');
    },
  }));
  readonly activityMutation = injectMutation(() => ({
    mutationFn: () => {
      const raw = this.activityForm.getRawValue();
      const body = {
        academicPeriodId: raw.academicPeriodId,
        sectionId: raw.sectionId,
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
      const body = {
        title: raw.title,
        summary: raw.summary,
        sortOrder: raw.sortOrder,
        academicPeriodId: this.creatingPeriodId(),
      };
      return id
        ? lastValueFrom(this.http.put(`/api/admin/academic/courses/${this.courseId}/sections/${id}`, body))
        : lastValueFrom(this.http.post(`/api/admin/academic/courses/${this.courseId}/sections`, body));
    },
    onSuccess: async () => {
      this.sectionOpen.set(false);
      await this.refreshCourse();
      await this.alerts.success('La unidad quedó guardada.');
    },
    onError: async (error: unknown) => {
      const message = (error as { error?: { message?: string } })?.error?.message;
      await this.alerts.error(message || 'No fue posible guardar la unidad.');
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
        opensAtUtc: new Date(raw.opensAtLocal).toISOString(),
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

  homeLink(): string {
    return this.auth.hasAnyRole(['Coordinador', 'Rector']) ? '/admin' : '/campus';
  }

  coursesLink(): string {
    return this.auth.hasAnyRole(['Coordinador', 'Rector']) ? '/admin/academic' : '/campus/courses';
  }

  assessmentLink(assessmentId: string): string[] {
    const base = this.router.url.startsWith('/admin') ? '/admin/courses' : '/campus/courses';
    return [base, this.courseId, 'assessments', assessmentId];
  }

  scrollTo(sectionId: string): void {
    document.getElementById(sectionId)?.scrollIntoView({ behavior: 'smooth', block: 'start' });
  }

  currentSchoolYear(item: CourseDetail): number {
    const today = new Date().toISOString().slice(0, 10);
    const current = item.periods.find((period) => period.isCurrent);
    if (current) {
      return current.schoolYear;
    }
    const upcoming = [...item.periods]
      .filter((period) => period.endsOn >= today)
      .sort((left, right) => left.startsOn.localeCompare(right.startsOn))[0];
    if (upcoming) {
      return upcoming.schoolYear;
    }
    const calendarYear = new Date().getFullYear();
    if (item.periods.some((period) => period.schoolYear === calendarYear)) {
      return calendarYear;
    }
    return [...item.periods].map((period) => period.schoolYear).sort((left, right) => right - left)[0] ?? calendarYear;
  }

  schoolYears(item: CourseDetail): number[] {
    return [...new Set(item.periods.map((period) => period.schoolYear))].sort((left, right) => right - left);
  }

  visiblePeriods(item: CourseDetail) {
    const year = this.selectedYear() || this.currentSchoolYear(item);
    return item.periods.filter((period) => period.schoolYear === year).sort((left, right) => left.order - right.order);
  }

  setYear(event: Event): void {
    const value = Number((event.target as HTMLSelectElement).value);
    this.selectedYear.set(Number.isFinite(value) ? value : 0);
  }

  materialSection(item: CourseDetail): CourseSectionItem | undefined {
    return item.sections.find((section) => section.title === 'Material' && !section.academicPeriodId);
  }

  periodUnits(item: CourseDetail, periodId: string): CourseSectionItem[] {
    return item.sections
      .filter((section) => section.academicPeriodId === periodId)
      .sort((left, right) => left.sortOrder - right.sortOrder);
  }

  unitActivities(item: CourseDetail, section: CourseSectionItem): CourseActivityItem[] {
    const firstUnit = this.periodUnits(item, section.academicPeriodId ?? '')[0];
    return item.activities.filter((activity) =>
      activity.sectionId === section.id
      || (!activity.sectionId && activity.academicPeriodId === section.academicPeriodId && firstUnit?.id === section.id),
    );
  }

  unitAssessments(item: CourseDetail, section: CourseSectionItem): CourseAssessmentItem[] {
    const firstUnit = this.periodUnits(item, section.academicPeriodId ?? '')[0];
    return item.assessments.filter((assessment) =>
      assessment.sectionId === section.id
      || (!assessment.sectionId && assessment.academicPeriodId === section.academicPeriodId && firstUnit?.id === section.id),
    );
  }

  rootPosts(item: CourseDetail): CourseForumPostItem[] {
    return item.forumPosts.filter((post) => !post.parentPostId);
  }

  repliesOf(item: CourseDetail, postId: string): CourseForumPostItem[] {
    return item.forumPosts.filter((post) => post.parentPostId === postId);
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

  startUnit(periodId: string): void {
    this.editingSectionId.set(null);
    this.creatingPeriodId.set(periodId);
    this.sectionForm.reset({ title: '', summary: '', sortOrder: 0 });
    this.sectionOpen.set(true);
  }

  editSection(section: CourseSectionItem): void {
    this.editingSectionId.set(section.id);
    this.creatingPeriodId.set(section.academicPeriodId);
    this.sectionForm.setValue({ title: section.title, summary: section.summary, sortOrder: section.sortOrder });
    this.sectionOpen.set(true);
  }

  async deleteSection(section: CourseSectionItem): Promise<void> {
    const confirmed = await this.alerts.confirmDelete('La unidad se eliminará. Sus materiales, actividades, evaluaciones y talleres pasan a otra unidad del mismo periodo.');
    if (!confirmed) {
      return;
    }
    try {
      await lastValueFrom(this.http.delete(`/api/admin/academic/courses/${this.courseId}/sections/${section.id}`));
      await this.refreshCourse();
      await this.alerts.success('La unidad quedó eliminada.');
    } catch (error: unknown) {
      const message = (error as { error?: { message?: string } })?.error?.message;
      await this.alerts.error(message || 'No fue posible eliminar la unidad.');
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

  startActivity(section: CourseSectionItem): void {
    this.editingActivityId.set(null);
    this.activityForm.reset({
      academicPeriodId: section.academicPeriodId ?? '',
      sectionId: section.id,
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
      sectionId: activity.sectionId ?? '',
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

  startAssessment(section: CourseSectionItem): void {
    this.editingAssessmentId.set(null);
    this.assessmentForm.reset({
      kind: 'Evaluacion',
      academicPeriodId: section.academicPeriodId ?? '',
      sectionId: section.id,
      title: '',
      description: '',
      opensAtLocal: '',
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
      opensAtLocal: this.toLocalInput(assessment.opensAtUtc),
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

  publishForum(): void {
    const raw = this.forumForm.getRawValue();
    this.forumMutation.mutate({ title: raw.title, body: raw.body, parentPostId: null });
  }

  publishReply(post: CourseForumPostItem): void {
    const raw = this.replyForm.getRawValue();
    this.forumMutation.mutate({ title: 'Respuesta', body: raw.body, parentPostId: post.id });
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
