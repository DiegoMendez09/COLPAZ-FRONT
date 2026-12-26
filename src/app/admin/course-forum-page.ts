import { DatePipe } from '@angular/common';
import { Component, inject, signal } from '@angular/core';
import { HttpClient } from '@angular/common/http';
import { ActivatedRoute, RouterLink } from '@angular/router';
import { toSignal } from '@angular/core/rxjs-interop';
import { map } from 'rxjs';
import { FormControl, FormGroup, ReactiveFormsModule, Validators } from '@angular/forms';
import { injectMutation, injectQuery, QueryClient } from '@tanstack/angular-query';
import { lastValueFrom } from 'rxjs';
import { AuthService } from '../core/auth.service';
import { AlertService } from '../core/alert.service';
import { CourseDetail, CourseForumItem, CourseForumPostItem } from '../core/models';
import { AppModal } from '../shared/app-modal';

@Component({
  selector: 'app-course-forum-page',
  imports: [DatePipe, RouterLink, ReactiveFormsModule, AppModal],
  template: `
    @if (courseQuery.isError()) {
      <p class="alert">No tiene permiso para ver este foro o el curso no existe.</p>
    } @else if (courseQuery.data(); as item) {
      <p><a [routerLink]="courseLink()"><i class="fa-solid fa-arrow-left" aria-hidden="true"></i> Volver al curso</a></p>
      <header class="campus-course-hero">
        <p class="eyebrow">Foro · {{ item.schoolYear }}</p>
        <h1>{{ selectedForum()?.title || 'Foros de ' + item.title }}</h1>
        <p>{{ selectedForum()?.description || 'Entre a un foro. Dentro puede haber varios subforos de la materia.' }}</p>
      </header>

      @if (!forumId()) {
        <section class="campus-course-section">
          <div class="admin-toolbar">
            <div>
              <h2>Foros del curso</h2>
              <p class="muted">Cada foro agrupa una conversación. El docente puede crear más de uno.</p>
            </div>
            @if (canWrite(item)) {
              <button type="button" class="btn-add" (click)="startForum()">
                <i class="fa-solid fa-plus" aria-hidden="true"></i>
                Crear foro
              </button>
            }
          </div>
          <div class="campus-announcement-list">
            @for (forum of item.forums; track forum.id) {
              <article class="campus-announcement">
                <div class="campus-announcement-icon">
                  <i class="fa-solid fa-comments" aria-hidden="true"></i>
                </div>
                <div>
                  <p class="campus-announcement-date">{{ forum.postCount }} conversaciones</p>
                  <h3>{{ forum.title }}</h3>
                  <p>{{ forum.description }}</p>
                  <div class="toolbar-actions">
                    <a class="btn" [routerLink]="forumLink(forum.id)">Entrar al foro</a>
                    @if (canWrite(item)) {
                      <button type="button" class="btn-secondary" (click)="editForum(forum)">Editar</button>
                      <button type="button" class="btn-secondary" (click)="deleteForum(forum)">Eliminar</button>
                    }
                  </div>
                </div>
              </article>
            } @empty {
              <p>Todavía no hay foros en este curso.</p>
            }
          </div>
        </section>
      } @else {
        <p><a [routerLink]="forumHomeLink()">Ver todos los foros</a></p>
        @if (!item.isArchived) {
          <section class="campus-course-section">
            <h2>Nueva conversación</h2>
            <form class="form-grid course-forum-form" [formGroup]="forumForm" (ngSubmit)="publishForum()">
              <label>Título <input formControlName="title" /></label>
              <label>Mensaje <textarea formControlName="body"></textarea></label>
              <button type="submit" [disabled]="forumForm.invalid">Publicar</button>
            </form>
          </section>
        }
        <section class="campus-course-section">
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
                @if (!item.isArchived) {
                  <form class="form-grid" [formGroup]="replyForm" (ngSubmit)="publishReply(post)">
                    <label>Responder <textarea formControlName="body"></textarea></label>
                    <button type="submit" class="btn-secondary" [disabled]="replyForm.invalid">Responder</button>
                  </form>
                }
              </article>
            } @empty {
              <p>Todavía no hay mensajes en este foro.</p>
            }
          </div>
        </section>
      }

      <app-modal [open]="forumOpen()" [title]="editingForumId() ? 'Editar foro' : 'Crear foro'" (closed)="forumOpen.set(false)">
        <form class="form-grid" [formGroup]="manageForm" (ngSubmit)="saveForum()">
          <label>Título <input formControlName="title" /></label>
          <label>Descripción <textarea formControlName="description"></textarea></label>
          <div class="toolbar-actions">
            <button type="submit" [disabled]="manageForm.invalid">Guardar</button>
            <button type="button" class="btn-secondary" (click)="forumOpen.set(false)">Cancelar</button>
          </div>
        </form>
      </app-modal>
    } @else {
      <p>Cargando foro...</p>
    }
  `,
})
export class CourseForumPage {
  private readonly http = inject(HttpClient);
  private readonly route = inject(ActivatedRoute);
  private readonly auth = inject(AuthService);
  private readonly queryClient = inject(QueryClient);
  private readonly alerts = inject(AlertService);
  readonly courseId = this.route.snapshot.paramMap.get('id') ?? '';
  readonly forumId = toSignal(this.route.paramMap.pipe(map((params) => params.get('forumId'))), { initialValue: this.route.snapshot.paramMap.get('forumId') });
  readonly forumOpen = signal(false);
  readonly editingForumId = signal<string | null>(null);
  readonly forumForm = new FormGroup({
    title: new FormControl('', { nonNullable: true, validators: [Validators.required] }),
    body: new FormControl('', { nonNullable: true, validators: [Validators.required] }),
  });
  readonly replyForm = new FormGroup({
    body: new FormControl('', { nonNullable: true, validators: [Validators.required] }),
  });
  readonly manageForm = new FormGroup({
    title: new FormControl('', { nonNullable: true, validators: [Validators.required] }),
    description: new FormControl('', { nonNullable: true }),
  });
  readonly courseQuery = injectQuery(() => ({
    queryKey: ['course-detail', this.courseId],
    queryFn: () => lastValueFrom(this.http.get<CourseDetail>(`/api/admin/academic/courses/${this.courseId}`)),
  }));
  readonly forumMutation = injectMutation(() => ({
    mutationFn: (body: { title: string; body: string; parentPostId: string | null; forumId: string | null }) =>
      lastValueFrom(this.http.post(`/api/admin/academic/courses/${this.courseId}/forum`, body)),
    onSuccess: async () => {
      this.forumForm.reset({ title: '', body: '' });
      this.replyForm.reset({ body: '' });
      await this.queryClient.invalidateQueries({ queryKey: ['course-detail', this.courseId] });
      await this.alerts.success('El mensaje quedó publicado en el foro.');
    },
    onError: async (error: unknown) => {
      const message = (error as { error?: { message?: string } })?.error?.message;
      await this.alerts.error(message || 'No fue posible publicar en el foro.');
    },
  }));
  readonly manageMutation = injectMutation(() => ({
    mutationFn: () => {
      const raw = this.manageForm.getRawValue();
      const id = this.editingForumId();
      return id
        ? lastValueFrom(this.http.put(`/api/admin/academic/courses/${this.courseId}/forums/${id}`, raw))
        : lastValueFrom(this.http.post(`/api/admin/academic/courses/${this.courseId}/forums`, raw));
    },
    onSuccess: async () => {
      this.forumOpen.set(false);
      await this.queryClient.invalidateQueries({ queryKey: ['course-detail', this.courseId] });
      await this.alerts.success('El foro quedó guardado.');
    },
    onError: async (error: unknown) => {
      const message = (error as { error?: { message?: string } })?.error?.message;
      await this.alerts.error(message || 'No fue posible guardar el foro.');
    },
  }));

  selectedForum(): CourseForumItem | undefined {
    const id = this.forumId();
    return (this.courseQuery.data()?.forums ?? []).find((forum) => forum.id === id);
  }

  canWrite(item: CourseDetail): boolean {
    return !item.isArchived && this.auth.hasAnyRole(['Coordinador', 'Rector', 'Profesor']);
  }

  courseLink(): string[] {
    const base = this.route.snapshot.pathFromRoot.some((part) => part.routeConfig?.path === 'admin') ? '/admin/courses' : '/campus/courses';
    return [base, this.courseId];
  }

  forumHomeLink(): string[] {
    return [...this.courseLink(), 'forum'];
  }

  forumLink(forumId: string): string[] {
    return [...this.courseLink(), 'forum', forumId];
  }

  rootPosts(item: CourseDetail): CourseForumPostItem[] {
    const id = this.forumId();
    return item.forumPosts.filter((post) => !post.parentPostId && (!id || post.forumId === id));
  }

  repliesOf(item: CourseDetail, postId: string): CourseForumPostItem[] {
    return item.forumPosts.filter((post) => post.parentPostId === postId);
  }

  startForum(): void {
    this.editingForumId.set(null);
    this.manageForm.reset({ title: '', description: '' });
    this.forumOpen.set(true);
  }

  editForum(forum: CourseForumItem): void {
    this.editingForumId.set(forum.id);
    this.manageForm.setValue({ title: forum.title, description: forum.description });
    this.forumOpen.set(true);
  }

  saveForum(): void {
    this.manageMutation.mutate();
  }

  async deleteForum(forum: CourseForumItem): Promise<void> {
    const confirmed = await this.alerts.confirmDelete('El foro se eliminará. Sus mensajes pasan a otro foro del curso.');
    if (!confirmed) {
      return;
    }
    try {
      await lastValueFrom(this.http.delete(`/api/admin/academic/courses/${this.courseId}/forums/${forum.id}`));
      await this.queryClient.invalidateQueries({ queryKey: ['course-detail', this.courseId] });
      await this.alerts.success('El foro quedó eliminado.');
    } catch (error: unknown) {
      const message = (error as { error?: { message?: string } })?.error?.message;
      await this.alerts.error(message || 'No fue posible eliminar el foro.');
    }
  }

  publishForum(): void {
    const raw = this.forumForm.getRawValue();
    this.forumMutation.mutate({ title: raw.title, body: raw.body, parentPostId: null, forumId: this.forumId() });
  }

  publishReply(post: CourseForumPostItem): void {
    const raw = this.replyForm.getRawValue();
    this.forumMutation.mutate({ title: 'Respuesta', body: raw.body, parentPostId: post.id, forumId: this.forumId() });
  }
}
