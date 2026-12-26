import { DatePipe } from '@angular/common';
import { Component, OnDestroy, computed, effect, inject, signal } from '@angular/core';
import { HttpClient } from '@angular/common/http';
import { ActivatedRoute, Router, RouterLink } from '@angular/router';
import { FormArray, FormControl, FormGroup, ReactiveFormsModule, Validators } from '@angular/forms';
import { injectMutation, injectQuery, QueryClient } from '@tanstack/angular-query';
import { lastValueFrom } from 'rxjs';
import { AuthService } from '../core/auth.service';
import { AlertService } from '../core/alert.service';
import {
  CourseAssessmentDetail,
  CourseAttemptItem,
  CourseQuestionItem,
} from '../core/models';
import { AppModal } from '../shared/app-modal';
import { DataTable, TableActionEvent, TableColumn, TableRow } from '../shared/data-table';

@Component({
  selector: 'app-course-assessment-page',
  imports: [DatePipe, RouterLink, ReactiveFormsModule, AppModal, DataTable],
  template: `
    @if (detailQuery.isError()) {
      <p class="alert">No tiene permiso para ver esta evaluación o la evaluación no existe.</p>
    } @else if (detailQuery.data(); as detail) {
      <p><a [routerLink]="courseLink()"><i class="fa-solid fa-arrow-left" aria-hidden="true"></i> Atrás</a></p>
      <header class="campus-course-hero">
        <p class="eyebrow">{{ assessmentLabel(detail.assessment.kind) }}</p>
        <h1>{{ detail.assessment.title }}</h1>
        <p>Cierra: {{ detail.assessment.dueAtUtc | date: 'd MMM y, h:mm a' }}</p>
      </header>

      @if (!taking() && !reviewing() && isStudent()) {
        <section class="quiz-info-card">
          <div>
            <h2>{{ detail.assessment.title }}</h2>
            <p>{{ detail.assessment.description }}</p>
            <p>Tiempo máximo: {{ detail.assessment.timeLimitMinutes }} {{ detail.assessment.timeLimitMinutes === 1 ? 'minuto' : 'minutos' }}</p>
            <p>Intentos: {{ detail.attemptsUsed }} de {{ detail.assessment.maxAttempts }}</p>
            <p>Queda la nota más alta.</p>
            <p>Nota máxima: {{ detail.assessment.maxScore }}</p>
          </div>
          @if (isStudent()) {
            <div class="toolbar-actions">
              @if (detail.attempt && !detail.attempt.submittedAtUtc) {
                <button type="button" class="btn" (click)="resumeAttempt()">Continuar</button>
              } @else if (detail.canStartAttempt) {
                <button type="button" class="btn" (click)="startAttempt()" [disabled]="startMutation.isPending()">
                  {{ detail.attemptsUsed > 0 ? 'Nuevo intento' : 'Empezar' }}
                </button>
              }
              @if (detail.attempt?.submittedAtUtc) {
                <button type="button" class="btn-secondary" (click)="showReview()">Ver resultado</button>
              }
            </div>
          }
        </section>

        @if (isStudent()) {
          <section class="quiz-grade-card">
            <h2>Tu calificación</h2>
            @if (detail.bestScore !== null && detail.bestScore !== undefined) {
              <p>{{ detail.bestScore }} de {{ detail.assessment.maxScore }}</p>
            } @else if (detail.attempt?.submittedAtUtc) {
              <p>El intento fue enviado y está pendiente de calificación.</p>
            } @else {
              <p>Todavía no hay calificación.</p>
            }
          </section>
        }
      }

      @if (reviewing() && detail.attempt; as attempt) {
        <section class="campus-course-section">
          <h2>Preguntas respondidas</h2>
          <ul class="quiz-review-list">
            @for (question of detail.questions; track question.id; let index = $index) {
              <li>
                <strong>Pregunta {{ index + 1 }}.</strong>
                {{ answered(attempt, question) ? 'Respondida' : 'Sin responder' }}
              </li>
            }
          </ul>
          <h2>Nota</h2>
          @if (attempt.score !== null && attempt.score !== undefined) {
            <p>{{ attempt.score }} de {{ detail.assessment.maxScore }}</p>
          } @else {
            <p>Pendiente de calificación. La nota aparece cuando el docente revise las respuestas abiertas.</p>
          }
          @if (detail.bestScore !== null && detail.bestScore !== undefined && detail.assessment.maxAttempts > 1) {
            <p>Nota más alta: {{ detail.bestScore }} de {{ detail.assessment.maxScore }}</p>
          }
          <div class="toolbar-actions">
            <button type="button" class="btn-secondary" (click)="reviewing.set(false)">Volver</button>
            @if (detail.canStartAttempt && isStudent()) {
              <button type="button" class="btn" (click)="startAttempt()">Nuevo intento</button>
            }
          </div>
        </section>
      }

      @if (canWrite()) {
        <section class="campus-course-section">
          <div class="admin-toolbar">
            <div>
              <h2>Preguntas</h2>
              <p class="muted">Programe opción múltiple, subida de archivo o respuesta libre.</p>
            </div>
            <button type="button" class="btn-add" (click)="startQuestion()">
              <i class="fa-solid fa-plus" aria-hidden="true"></i>
              Agregar pregunta
            </button>
          </div>
          <div class="campus-announcement-list">
            @for (question of detail.questions; track question.id; let index = $index) {
              <article class="campus-announcement">
                <div class="campus-announcement-icon">{{ index + 1 }}</div>
                <div>
                  <p class="campus-announcement-date">{{ questionLabel(question.kind) }} · {{ question.points }} puntos</p>
                  <h3>{{ question.prompt }}</h3>
                  @if (question.kind === 'MultipleChoice') {
                    <ul>
                      @for (option of question.options; track option.id) {
                        <li>{{ option.text }} @if (option.isCorrect) { <strong>Correcta</strong> }</li>
                      }
                    </ul>
                  }
                  <div class="toolbar-actions">
                    <button type="button" class="btn-secondary" (click)="editQuestion(question)">Editar</button>
                    <button type="button" class="btn-secondary" (click)="deleteQuestion(question)">Eliminar</button>
                  </div>
                </div>
              </article>
            } @empty {
              <p>Todavía no hay preguntas programadas.</p>
            }
          </div>
        </section>

        <section class="campus-course-section">
          <div class="admin-toolbar">
            <div>
              <h2>Calificación</h2>
              <p class="muted">Revise cada intento y abra el detalle para ver las respuestas del estudiante.</p>
            </div>
          </div>
          <app-data-table
            caption="Intentos de los estudiantes"
            [columns]="attemptColumns"
            [rows]="attemptRows()"
            emptyText="Todavía no hay intentos."
            (actionClick)="openAttemptDetail($event)"
          />
        </section>

        @if (selectedAttempt(); as attempt) {
          <section class="campus-course-section quiz-grade-detail">
            <div class="admin-toolbar">
              <div>
                <h2>Respuestas de {{ attempt.studentName }}</h2>
                <p class="muted">{{ attempt.submittedAtUtc ? 'Enviado' : 'En curso' }} · Nota {{ attempt.score ?? 'pendiente' }}</p>
              </div>
              <button type="button" class="btn-secondary" (click)="selectedAttemptId.set(null)">Cerrar detalle</button>
            </div>
            @if (attempt.submittedAtUtc) {
              <form class="quiz-answer-list" (submit)="$event.preventDefault(); gradeAttempt(attempt)">
                @for (question of detail.questions; track question.id; let index = $index) {
                  <article class="quiz-answer-card">
                    <p class="campus-announcement-date">Pregunta {{ index + 1 }} · {{ questionLabel(question.kind) }} · {{ question.points }} puntos</p>
                    <h3>{{ question.prompt }}</h3>
                    <p><strong>Respuesta:</strong> {{ answerText(attempt, question) }}</p>
                    @if (question.kind === 'MultipleChoice') {
                      <p class="muted">Correcta: {{ correctOptionText(question) }}</p>
                    }
                    <label>
                      Puntos otorgados
                      <input type="number" min="0" [max]="question.points" step="0.1" [value]="gradeValue(attempt, question.id)" (input)="setGrade(attempt.id, question.id, $event)" (change)="setGrade(attempt.id, question.id, $event)" />
                    </label>
                  </article>
                }
                <button type="submit">Guardar calificación</button>
              </form>
            } @else {
              <p>El estudiante todavía está presentando esta evaluación o quiz.</p>
            }
          </section>
        }
      }

      @if (taking() && currentQuestion(); as question) {
        <section class="quiz-take">
          <div class="quiz-status">
            <p><strong>Tiempo restante</strong> {{ remainingLabel() }}</p>
            <p class="muted">{{ saveStatus() }}</p>
          </div>
          <aside class="quiz-nav" aria-label="Navegación del cuestionario">
            <h2>Navegación</h2>
            <div class="quiz-nav-grid">
              @for (item of detail.questions; track item.id; let index = $index) {
                <button type="button" [class.active]="questionIndex() === index" (click)="questionIndex.set(index)">{{ index + 1 }}</button>
              }
            </div>
            @if (!detail.attempt?.submittedAtUtc && isStudent()) {
              <button type="button" class="btn" (click)="submitAttempt()">Terminar</button>
            }
          </aside>
          <article class="quiz-question">
            <p class="campus-announcement-date">Pregunta {{ questionIndex() + 1 }} · {{ question.points }} puntos</p>
            <h2>{{ question.prompt }}</h2>
            @if (question.kind === 'MultipleChoice') {
              <div class="quiz-options">
                @for (option of question.options; track option.id; let optionIndex = $index) {
                  <label class="quiz-option" [class.selected]="answers()[question.id]?.selectedOptionId === option.id">
                    <input
                      type="radio"
                      [name]="question.id"
                      [checked]="answers()[question.id]?.selectedOptionId === option.id"
                      [disabled]="!!detail.attempt?.submittedAtUtc || !isStudent()"
                      (change)="selectOption(question.id, option.id)"
                    />
                    <span>{{ optionLetter(optionIndex) }}</span>
                    <span>{{ option.text }}</span>
                  </label>
                }
              </div>
            }
            @if (question.kind === 'FreeText') {
              <label>Respuesta
                <textarea
                  [value]="answers()[question.id]?.textAnswer ?? ''"
                  [disabled]="!!detail.attempt?.submittedAtUtc || !isStudent()"
                  (input)="setText(question.id, $event)"
                ></textarea>
              </label>
            }
            @if (question.kind === 'FileUpload') {
              <label>Enlace del archivo
                <input
                  [value]="answers()[question.id]?.fileUrl ?? ''"
                  [disabled]="!!detail.attempt?.submittedAtUtc || !isStudent()"
                  (input)="setFileUrl(question.id, $event)"
                />
              </label>
              <label>Nombre del archivo
                <input
                  [value]="answers()[question.id]?.fileName ?? ''"
                  [disabled]="!!detail.attempt?.submittedAtUtc || !isStudent()"
                  (input)="setFileName(question.id, $event)"
                />
              </label>
              <p class="muted">Cuando esté el almacenamiento, el archivo se subirá directamente.</p>
            }
          </article>
        </section>
      }

      <app-modal [open]="questionOpen()" [title]="editingQuestionId() ? 'Editar pregunta' : 'Agregar pregunta'" (closed)="questionOpen.set(false)">
        <form class="form-grid" [formGroup]="questionForm" (ngSubmit)="saveQuestion()">
          <label>Enunciado <textarea formControlName="prompt"></textarea></label>
          <label>Tipo
            <select formControlName="kind">
              <option value="MultipleChoice">Opción múltiple</option>
              <option value="FileUpload">Subir archivo</option>
              <option value="FreeText">Respuesta libre</option>
            </select>
          </label>
          <label>Puntos <input type="number" min="0.1" step="0.1" formControlName="points" /></label>
          @if (questionForm.controls.kind.value === 'MultipleChoice') {
            <div formArrayName="options" class="quiz-option-editor">
              @for (option of optionControls(); track option; let index = $index) {
                <div class="quiz-option-row" [formGroupName]="index">
                  <label>
                    Opción {{ optionLetter(index) }}
                    <input formControlName="text" />
                  </label>
                  <label class="quiz-correct-choice">
                    <input type="radio" name="correctOption" [checked]="option.controls.isCorrect.value" (change)="markCorrect(index)" />
                    Correcta
                  </label>
                  <button
                    type="button"
                    class="btn-secondary quiz-option-remove"
                    (click)="removeOption(index)"
                    [disabled]="optionControls().length <= 2"
                  >
                    Quitar
                  </button>
                </div>
              }
              <button type="button" class="btn-secondary" (click)="addOption()">Agregar opción</button>
            </div>
          }
          <div class="toolbar-actions">
            <button type="submit" [disabled]="questionForm.invalid">Guardar pregunta</button>
            <button type="button" class="btn-secondary" (click)="questionOpen.set(false)">Cancelar</button>
          </div>
        </form>
      </app-modal>
    } @else {
      <p>Cargando evaluación...</p>
    }
  `,
})
export class CourseAssessmentPage implements OnDestroy {
  private readonly http = inject(HttpClient);
  private readonly route = inject(ActivatedRoute);
  private readonly router = inject(Router);
  private readonly auth = inject(AuthService);
  private readonly queryClient = inject(QueryClient);
  private readonly alerts = inject(AlertService);
  readonly courseId = signal(this.route.snapshot.paramMap.get('id') ?? '');
  readonly assessmentId = signal(this.route.snapshot.paramMap.get('assessmentId') ?? '');
  readonly taking = signal(false);
  readonly reviewing = signal(false);
  readonly remainingSeconds = signal(0);
  readonly saveStatus = signal('Las respuestas se guardan solas.');
  readonly questionOpen = signal(false);
  private timerId: number | null = null;
  private saveTimer: number | null = null;
  private finishing = false;
  private pendingClose = false;
  private endsAtMs = 0;
  readonly editingQuestionId = signal<string | null>(null);
  readonly questionIndex = signal(0);
  readonly answers = signal<Record<string, { selectedOptionId: string | null; textAnswer: string; fileUrl: string; fileName: string }>>({});
  readonly grades = signal<Record<string, Record<string, number>>>({});
  readonly selectedAttemptId = signal<string | null>(null);
  readonly attemptColumns: TableColumn[] = [
    { key: 'student', header: 'Estudiante' },
    { key: 'attempt', header: 'Intento' },
    { key: 'status', header: 'Estado', kind: 'status' },
    { key: 'score', header: 'Nota' },
    { key: 'submitted', header: 'Entrega' },
  ];
  readonly attemptRows = computed<TableRow[]>(() => {
    const attempts = [...(this.detailQuery.data()?.attempts ?? [])].sort((left, right) => left.startedAtUtc.localeCompare(right.startedAtUtc));
    const counts = new Map<string, number>();
    const numbers = new Map<string, number>();
    for (const attempt of attempts) {
      const next = (counts.get(attempt.studentUserId) ?? 0) + 1;
      counts.set(attempt.studentUserId, next);
      numbers.set(attempt.id, next);
    }
    return [...attempts].reverse().map((attempt) => {
      const next = numbers.get(attempt.id) ?? 1;
      const submitted = !!attempt.submittedAtUtc;
      return {
        id: attempt.id,
        cells: {
          student: attempt.studentName,
          attempt: String(next),
          status: submitted ? 'Enviado' : 'En curso',
          score: attempt.score === null || attempt.score === undefined ? 'Sin nota' : String(attempt.score),
          submitted: attempt.submittedAtUtc ? new Date(attempt.submittedAtUtc).toLocaleString('es-CO') : '—',
        },
        statuses: {
          status: { label: submitted ? 'Enviado' : 'En curso', tone: submitted ? 'ok' : 'warn' },
        },
        actions: [{ id: 'detail', label: 'Ver respuestas', icon: 'fa-solid fa-eye', tone: 'edit' }],
      };
    });
  });
  readonly selectedAttempt = computed(() => this.detailQuery.data()?.attempts.find((attempt) => attempt.id === this.selectedAttemptId()) ?? null);
  readonly questionForm = new FormGroup({
    prompt: new FormControl('', { nonNullable: true, validators: [Validators.required] }),
    kind: new FormControl('MultipleChoice', { nonNullable: true, validators: [Validators.required] }),
    points: new FormControl(1, { nonNullable: true, validators: [Validators.required, Validators.min(0.1)] }),
    options: new FormArray([this.createOption(true), this.createOption(false)]),
  });
  readonly detailQuery = injectQuery(() => ({
    queryKey: ['course-assessment', this.courseId(), this.assessmentId()],
    queryFn: () =>
      lastValueFrom(
        this.http.get<CourseAssessmentDetail>(`/api/admin/academic/courses/${this.courseId()}/assessments/${this.assessmentId()}`),
      ),
  }));
  readonly currentQuestion = computed(() => this.detailQuery.data()?.questions[this.questionIndex()] ?? null);
  readonly startMutation = injectMutation(() => ({
    mutationFn: () =>
      lastValueFrom(this.http.post<CourseAttemptItem>(`/api/admin/academic/courses/${this.courseId()}/assessments/${this.assessmentId()}/attempts`, {})),
    onSuccess: async (attempt) => {
      this.loadAnswers(attempt);
      this.restoreLocal(attempt.id);
      this.reviewing.set(false);
      this.taking.set(true);
      this.startTimer(attempt);
      await this.refresh();
    },
    onError: async (error: unknown) => {
      const message = (error as { error?: { message?: string } })?.error?.message;
      await this.alerts.error(message || 'No fue posible abrir la evaluación.');
    },
  }));
  readonly questionMutation = injectMutation(() => ({
    mutationFn: () => {
      const raw = this.questionForm.getRawValue();
      const body = {
        prompt: raw.prompt,
        kind: raw.kind,
        sortOrder: 0,
        points: Number(raw.points),
        options: raw.kind === 'MultipleChoice' ? raw.options : [],
      };
      const id = this.editingQuestionId();
      return id
        ? lastValueFrom(this.http.put(`/api/admin/academic/courses/${this.courseId()}/assessments/${this.assessmentId()}/questions/${id}`, body))
        : lastValueFrom(this.http.post(`/api/admin/academic/courses/${this.courseId()}/assessments/${this.assessmentId()}/questions`, body));
    },
    onSuccess: async () => {
      this.questionOpen.set(false);
      await this.refresh();
      await this.alerts.success('La pregunta quedó guardada.');
    },
    onError: async (error: unknown) => {
      const message = (error as { error?: { message?: string } })?.error?.message;
      await this.alerts.error(message || 'No fue posible guardar la pregunta.');
    },
  }));

  constructor() {
    this.route.paramMap.subscribe((params) => {
      this.courseId.set(params.get('id') ?? '');
      this.assessmentId.set(params.get('assessmentId') ?? '');
    });
    effect(() => {
      const detail = this.detailQuery.data();
      const attempt = detail?.attempt;
      if (this.isStudent() && attempt && !attempt.submittedAtUtc && !this.taking() && !this.reviewing()) {
        this.loadAnswers(attempt);
        this.restoreLocal(attempt.id);
        this.taking.set(true);
        this.startTimer(attempt);
      } else if (this.isStudent() && attempt?.submittedAtUtc && localStorage.getItem(this.storageKey(attempt.id)) && !this.reviewing()) {
        this.loadAnswers(attempt);
        this.restoreLocal(attempt.id);
        localStorage.removeItem(this.storageKey(attempt.id));
        this.taking.set(false);
        this.reviewing.set(true);
      }
    });
    window.addEventListener('online', this.flushOnline);
    window.addEventListener('offline', this.markOffline);
    document.addEventListener('visibilitychange', this.flushHidden);
  }

  ngOnDestroy(): void {
    this.stopTimer();
    window.removeEventListener('online', this.flushOnline);
    window.removeEventListener('offline', this.markOffline);
    document.removeEventListener('visibilitychange', this.flushHidden);
  }

  canWrite(): boolean {
    return this.auth.hasAnyRole(['Coordinador', 'Rector', 'Profesor']);
  }

  isStudent(): boolean {
    return this.auth.hasAnyRole(['Estudiante']);
  }

  courseLink(): string[] {
    const base = this.router.url.startsWith('/admin') ? '/admin/courses' : '/campus/courses';
    return [base, this.courseId()];
  }

  assessmentLabel(kind: string): string {
    return kind === 'Quiz' || kind === 'Taller' ? 'Quiz' : 'Evaluación';
  }

  questionLabel(kind: string): string {
    if (kind === 'FileUpload') {
      return 'Subir archivo';
    }
    if (kind === 'FreeText') {
      return 'Respuesta libre';
    }
    return 'Opción múltiple';
  }

  optionLetter(index: number): string {
    return String.fromCharCode(97 + index);
  }

  optionControls(): FormGroup<{ text: FormControl<string>; isCorrect: FormControl<boolean> }>[] {
    return this.questionForm.controls.options.controls;
  }

  startQuestion(): void {
    this.editingQuestionId.set(null);
    this.questionForm.reset({ prompt: '', kind: 'MultipleChoice', points: 1 });
    this.questionForm.controls.options.clear();
    this.questionForm.controls.options.push(this.createOption(true));
    this.questionForm.controls.options.push(this.createOption(false));
    this.questionOpen.set(true);
  }

  editQuestion(question: CourseQuestionItem): void {
    this.editingQuestionId.set(question.id);
    this.questionForm.controls.prompt.setValue(question.prompt);
    this.questionForm.controls.kind.setValue(question.kind);
    this.questionForm.controls.points.setValue(question.points);
    this.questionForm.controls.options.clear();
    if (question.options.length > 0) {
      for (const option of question.options) {
        this.questionForm.controls.options.push(
          new FormGroup({
            text: new FormControl(option.text, { nonNullable: true, validators: [Validators.required] }),
            isCorrect: new FormControl(!!option.isCorrect, { nonNullable: true }),
          }),
        );
      }
    } else {
      this.questionForm.controls.options.push(this.createOption(true));
      this.questionForm.controls.options.push(this.createOption(false));
    }
    this.questionOpen.set(true);
  }

  addOption(): void {
    this.questionForm.controls.options.push(this.createOption(false));
  }

  removeOption(index: number): void {
    if (this.questionForm.controls.options.length <= 2) {
      return;
    }
    const wasCorrect = this.questionForm.controls.options.at(index).controls.isCorrect.value;
    this.questionForm.controls.options.removeAt(index);
    if (wasCorrect) {
      this.markCorrect(0);
    }
  }

  openAttemptDetail(event: TableActionEvent): void {
    this.selectedAttemptId.set(event.rowId);
  }

  correctOptionText(question: CourseQuestionItem): string {
    return question.options.find((option) => option.isCorrect)?.text ?? 'Sin definir';
  }

  markCorrect(index: number): void {
    this.questionForm.controls.options.controls.forEach((option, current) => option.controls.isCorrect.setValue(current === index));
  }

  saveQuestion(): void {
    this.questionMutation.mutate();
  }

  async deleteQuestion(question: CourseQuestionItem): Promise<void> {
    const confirmed = await this.alerts.confirmDelete('La pregunta se eliminará.');
    if (!confirmed) {
      return;
    }
    await lastValueFrom(this.http.delete(`/api/admin/academic/courses/${this.courseId()}/assessments/${this.assessmentId()}/questions/${question.id}`));
    await this.refresh();
    await this.alerts.success('La pregunta quedó eliminada.');
  }

  startAttempt(): void {
    this.startMutation.mutate();
  }

  resumeAttempt(): void {
    const attempt = this.detailQuery.data()?.attempt;
    if (!attempt) {
      return;
    }
    this.loadAnswers(attempt);
    this.restoreLocal(attempt.id);
    this.taking.set(true);
    this.startTimer(attempt);
  }

  showReview(): void {
    this.taking.set(false);
    this.reviewing.set(true);
  }

  remainingLabel(): string {
    const total = this.remainingSeconds();
    const minutes = Math.floor(total / 60);
    const seconds = total % 60;
    return `${minutes}:${seconds.toString().padStart(2, '0')}`;
  }

  answered(attempt: CourseAttemptItem, question: CourseQuestionItem): boolean {
    const local = this.answers()[question.id];
    const stored = attempt.answers.find((item) => item.questionId === question.id);
    if (question.kind === 'MultipleChoice') {
      return !!(local?.selectedOptionId || stored?.selectedOptionId);
    }
    if (question.kind === 'FileUpload') {
      return !!(local?.fileUrl || local?.fileName || stored?.fileUrl || stored?.fileName);
    }
    return !!(local?.textAnswer?.trim() || stored?.textAnswer?.trim());
  }

  selectOption(questionId: string, optionId: string): void {
    this.patchAnswer(questionId, { selectedOptionId: optionId });
  }

  setText(questionId: string, event: Event): void {
    this.patchAnswer(questionId, { textAnswer: (event.target as HTMLTextAreaElement).value });
  }

  setFileUrl(questionId: string, event: Event): void {
    this.patchAnswer(questionId, { fileUrl: (event.target as HTMLInputElement).value });
  }

  setFileName(questionId: string, event: Event): void {
    this.patchAnswer(questionId, { fileName: (event.target as HTMLInputElement).value });
  }

  async submitAttempt(): Promise<void> {
    await this.finishAttempt(false);
  }

  answerText(attempt: CourseAttemptItem, question: CourseQuestionItem): string {
    const answer = attempt.answers.find((item) => item.questionId === question.id);
    if (!answer) {
      return 'Sin respuesta';
    }
    if (question.kind === 'MultipleChoice') {
      return question.options.find((option) => option.id === answer.selectedOptionId)?.text ?? 'Sin respuesta';
    }
    if (question.kind === 'FileUpload') {
      return answer.fileName || answer.fileUrl || 'Sin archivo';
    }
    return answer.textAnswer || 'Sin respuesta';
  }

  gradeValue(attempt: CourseAttemptItem, questionId: string): number {
    return this.grades()[attempt.id]?.[questionId] ?? attempt.answers.find((item) => item.questionId === questionId)?.awardedPoints ?? 0;
  }

  setGrade(attemptId: string, questionId: string, event: Event): void {
    const value = Number((event.target as HTMLInputElement).value);
    this.grades.update((current) => ({
      ...current,
      [attemptId]: { ...(current[attemptId] ?? {}), [questionId]: value },
    }));
  }

  async gradeAttempt(attempt: CourseAttemptItem): Promise<void> {
    const questions = this.detailQuery.data()?.questions ?? [];
    const payload = questions.map((question) => ({
      questionId: question.id,
      awardedPoints: this.gradeValue(attempt, question.id),
    }));
    await lastValueFrom(
      this.http.put(`/api/admin/academic/courses/${this.courseId()}/assessments/${this.assessmentId()}/attempts/${attempt.id}/grade`, payload),
    );
    await this.refresh();
    await this.alerts.success('La calificación quedó guardada.');
  }

  private createOption(isCorrect: boolean): FormGroup<{ text: FormControl<string>; isCorrect: FormControl<boolean> }> {
    return new FormGroup({
      text: new FormControl('', { nonNullable: true, validators: [Validators.required] }),
      isCorrect: new FormControl(isCorrect, { nonNullable: true }),
    });
  }

  private loadAnswers(attempt: CourseAttemptItem): void {
    const next: Record<string, { selectedOptionId: string | null; textAnswer: string; fileUrl: string; fileName: string }> = {};
    for (const answer of attempt.answers) {
      next[answer.questionId] = {
        selectedOptionId: answer.selectedOptionId,
        textAnswer: answer.textAnswer,
        fileUrl: answer.fileUrl,
        fileName: answer.fileName ?? '',
      };
    }
    this.answers.set(next);
  }

  private patchAnswer(
    questionId: string,
    patch: Partial<{ selectedOptionId: string | null; textAnswer: string; fileUrl: string; fileName: string }>,
  ): void {
    this.answers.update((current) => ({
      ...current,
      [questionId]: {
        selectedOptionId: current[questionId]?.selectedOptionId ?? null,
        textAnswer: current[questionId]?.textAnswer ?? '',
        fileUrl: current[questionId]?.fileUrl ?? '',
        fileName: current[questionId]?.fileName ?? '',
        ...patch,
      },
    }));
    this.persistLocal();
    this.queueSave();
  }

  private startTimer(attempt: CourseAttemptItem): void {
    this.stopTimer();
    this.endsAtMs = attempt.endsAtUtc ? Date.parse(attempt.endsAtUtc) : Date.now() + Math.max(0, attempt.remainingSeconds) * 1000;
    this.tickTimer();
    if (this.remainingSeconds() > 0) {
      this.timerId = window.setInterval(() => this.tickTimer(), 1000);
    }
  }

  private tickTimer(): void {
    const left = Math.max(0, Math.ceil((this.endsAtMs - Date.now()) / 1000));
    this.remainingSeconds.set(left);
    if (left <= 0) {
      void this.finishAttempt(true);
    }
  }

  private stopTimer(): void {
    if (this.timerId !== null) {
      window.clearInterval(this.timerId);
      this.timerId = null;
    }
  }

  private queueSave(): void {
    if (this.saveTimer !== null) {
      window.clearTimeout(this.saveTimer);
    }
    this.saveTimer = window.setTimeout(() => {
      void this.saveAnswers();
    }, 400);
  }

  private async saveAnswers(): Promise<void> {
    const attempt = this.detailQuery.data()?.attempt;
    if (!attempt || attempt.submittedAtUtc || !this.taking()) {
      return;
    }
    this.persistLocal();
    if (!navigator.onLine) {
      this.saveStatus.set('Sin internet. Las respuestas quedan guardadas en este equipo.');
      return;
    }
    try {
      const saved = await lastValueFrom(
        this.http.put<CourseAttemptItem>(`/api/admin/academic/courses/${this.courseId()}/assessments/${this.assessmentId()}/attempts/${attempt.id}`, this.answerPayload()),
      );
      if (saved.submittedAtUtc) {
        await this.afterSubmit();
        return;
      }
      this.saveStatus.set('Respuestas guardadas.');
    } catch {
      this.saveStatus.set('No se pudo enviar ahora. Se reintentará al volver la conexión.');
    }
  }

  private async finishAttempt(byTime: boolean): Promise<void> {
    if (this.finishing) {
      return;
    }
    const attempt = this.detailQuery.data()?.attempt;
    if (!attempt) {
      return;
    }
    this.finishing = true;
    this.stopTimer();
    this.persistLocal();
    if (byTime) {
      this.taking.set(false);
      this.reviewing.set(true);
    }
    try {
      if (!navigator.onLine) {
        this.pendingClose = true;
        this.saveStatus.set('Sin internet. El intento se cerrará al volver la conexión.');
        this.finishing = false;
        return;
      }
      await lastValueFrom(
        this.http.put(`/api/admin/academic/courses/${this.courseId()}/assessments/${this.assessmentId()}/attempts/${attempt.id}`, this.answerPayload()),
      );
      await lastValueFrom(
        this.http.post(`/api/admin/academic/courses/${this.courseId()}/assessments/${this.assessmentId()}/attempts/${attempt.id}/submit`, {}),
      );
      localStorage.removeItem(this.storageKey(attempt.id));
      this.pendingClose = false;
      await this.afterSubmit();
      if (byTime) {
        await this.alerts.success('Se acabó el tiempo. La evaluación se cerró.');
      }
    } catch {
      this.pendingClose = true;
      this.taking.set(false);
      this.reviewing.set(true);
      this.saveStatus.set('No se pudo cerrar todavía. Se reintentará al volver la conexión.');
      this.finishing = false;
    }
  }

  private async afterSubmit(): Promise<void> {
    const attempt = this.detailQuery.data()?.attempt;
    if (attempt) {
      localStorage.removeItem(this.storageKey(attempt.id));
    }
    this.taking.set(false);
    this.reviewing.set(true);
    this.pendingClose = false;
    this.finishing = false;
    await this.refresh();
  }

  private persistLocal(): void {
    const attempt = this.detailQuery.data()?.attempt;
    if (!attempt) {
      return;
    }
    localStorage.setItem(
      this.storageKey(attempt.id),
      JSON.stringify({
        answers: this.answers(),
        endsAtUtc: attempt.endsAtUtc,
      }),
    );
  }

  private restoreLocal(attemptId: string): void {
    const raw = localStorage.getItem(this.storageKey(attemptId));
    if (!raw) {
      return;
    }
    try {
      const parsed: unknown = JSON.parse(raw);
      if (!parsed || typeof parsed !== 'object') {
        return;
      }
      const record = parsed as {
        answers?: Record<string, { selectedOptionId: string | null; textAnswer: string; fileUrl: string; fileName: string }>;
        endsAtUtc?: string | null;
      };
      const stored = record.answers ?? (parsed as Record<string, { selectedOptionId: string | null; textAnswer: string; fileUrl: string; fileName: string }>);
      this.answers.update((current) => ({ ...current, ...stored }));
      if (typeof record.endsAtUtc === 'string') {
        this.endsAtMs = Date.parse(record.endsAtUtc);
      }
    } catch {
      localStorage.removeItem(this.storageKey(attemptId));
    }
  }

  private storageKey(attemptId: string): string {
    return `nsp-attempt-${attemptId}`;
  }

  private readonly flushOnline = (): void => {
    this.saveStatus.set('Conexión recuperada. Guardando respuestas...');
    void this.saveAnswers();
    if (this.pendingClose || (this.remainingSeconds() <= 0 && (this.taking() || this.reviewing()))) {
      void this.finishAttempt(true);
    }
  };

  private readonly markOffline = (): void => {
    this.saveStatus.set('Sin internet. Las respuestas quedan guardadas en este equipo.');
  };

  private readonly flushHidden = (): void => {
    if (document.visibilityState === 'hidden') {
      void this.saveAnswers();
      return;
    }
    if (this.taking() || this.pendingClose) {
      this.tickTimer();
      void this.saveAnswers();
    }
  };

  private answerPayload(): { questionId: string; selectedOptionId: string | null; textAnswer: string; fileUrl: string; storageKey: string | null; fileName: string | null }[] {
    return Object.entries(this.answers()).map(([questionId, answer]) => ({
      questionId,
      selectedOptionId: answer.selectedOptionId,
      textAnswer: answer.textAnswer,
      fileUrl: answer.fileUrl,
      storageKey: null,
      fileName: answer.fileName || null,
    }));
  }

  private async refresh(): Promise<void> {
    await this.queryClient.invalidateQueries({ queryKey: ['course-assessment', this.courseId(), this.assessmentId()] });
  }
}
