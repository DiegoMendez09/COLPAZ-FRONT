import { DatePipe } from '@angular/common';
import { Component, computed, inject, signal } from '@angular/core';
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

@Component({
  selector: 'app-course-assessment-page',
  imports: [DatePipe, RouterLink, ReactiveFormsModule, AppModal],
  template: `
    @if (detailQuery.isError()) {
      <p class="alert">No tiene permiso para ver esta evaluación o la evaluación no existe.</p>
    } @else if (detailQuery.data(); as detail) {
      <p><a [routerLink]="courseLink()"><i class="fa-solid fa-arrow-left" aria-hidden="true"></i> Atrás</a></p>
      <header class="campus-course-hero">
        <p class="eyebrow">{{ detail.assessment.kind === 'Taller' ? 'Taller' : 'Evaluación' }}</p>
        <h1>{{ detail.assessment.title }}</h1>
        <p>Abrió: {{ detail.assessment.opensAtUtc | date: 'd MMM y, h:mm a' }} | Cierra: {{ detail.assessment.dueAtUtc | date: 'd MMM y, h:mm a' }}</p>
      </header>

      @if (!taking()) {
        <section class="quiz-info-card">
          <div>
            <h2>Información {{ detail.assessment.kind === 'Taller' ? 'del taller' : 'del test' }}</h2>
            <p>{{ detail.assessment.description }}</p>
            <p>Método de calificación: calificación más alta</p>
            <p>Nota máxima: {{ detail.assessment.maxScore }}</p>
          </div>
          @if (isStudent()) {
            <button type="button" class="btn" (click)="startAttempt()" [disabled]="startMutation.isPending()">
              {{ detail.attempt?.submittedAtUtc ? 'Ver intento' : 'Accede al test' }}
            </button>
          }
        </section>

        @if (isStudent()) {
          <section class="quiz-grade-card">
            <button type="button" class="quiz-grade-toggle" (click)="gradeOpen.set(!gradeOpen())">
              <i class="fa-solid" [class.fa-chevron-down]="!gradeOpen()" [class.fa-chevron-up]="gradeOpen()" aria-hidden="true"></i>
              Tu calificación
            </button>
            @if (gradeOpen()) {
              @if (detail.attempt?.score !== null && detail.attempt?.score !== undefined) {
                <p>{{ detail.attempt?.score }} de {{ detail.assessment.maxScore }}</p>
              } @else if (detail.attempt?.submittedAtUtc) {
                <p>El intento fue enviado y está pendiente de calificación.</p>
              } @else {
                <p>Todavía no hay calificación.</p>
              }
            }
          </section>
        }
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
          <h2>Intentos</h2>
          @for (attempt of detail.attempts; track attempt.id) {
            <article class="quiz-attempt-card">
              <p><strong>{{ attempt.studentName }}</strong> · {{ attempt.submittedAtUtc ? 'Enviado' : 'En curso' }} · {{ attempt.score ?? 'Sin nota' }}</p>
              @if (attempt.submittedAtUtc) {
                <form class="form-grid" (ngSubmit)="gradeAttempt(attempt)">
                  @for (question of detail.questions; track question.id) {
                    <label>
                      {{ question.prompt }}
                      <span class="muted">{{ answerText(attempt, question) }}</span>
                      <input type="number" min="0" [max]="question.points" step="0.1" [value]="gradeValue(attempt, question.id)" (input)="setGrade(attempt.id, question.id, $event)" />
                    </label>
                  }
                  <button type="submit">Guardar calificación</button>
                </form>
              }
            </article>
          } @empty {
            <p>Todavía no hay intentos.</p>
          }
        </section>
      }

      @if (taking() && currentQuestion(); as question) {
        <section class="quiz-take">
          <div class="quiz-status">
            <p><strong>Estado</strong> {{ detail.attempt?.submittedAtUtc ? 'Finalizado' : 'En curso' }}</p>
            <p><strong>Iniciado</strong> {{ detail.attempt?.startedAtUtc | date: 'd MMM y, h:mm a' }}</p>
            @if (detail.attempt?.submittedAtUtc) {
              <p><strong>Completado</strong> {{ detail.attempt?.submittedAtUtc | date: 'd MMM y, h:mm a' }}</p>
            }
            @if (detail.attempt?.score !== null && detail.attempt?.score !== undefined) {
              <p><strong>Calificación</strong> {{ detail.attempt?.score }} de {{ detail.assessment.maxScore }}</p>
            }
          </div>
          <aside class="quiz-nav" aria-label="Navegación del cuestionario">
            <h2>Navegación</h2>
            <div class="quiz-nav-grid">
              @for (item of detail.questions; track item.id; let index = $index) {
                <button type="button" [class.active]="questionIndex() === index" (click)="questionIndex.set(index)">{{ index + 1 }}</button>
              }
            </div>
            @if (!detail.attempt?.submittedAtUtc && isStudent()) {
              <button type="button" class="btn" (click)="submitAttempt()">Enviar evaluación</button>
            } @else {
              <button type="button" class="btn-secondary" (click)="taking.set(false)">Volver</button>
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
            @if (!detail.attempt?.submittedAtUtc && isStudent()) {
              <button type="button" class="btn" (click)="saveAnswers()">Guardar respuesta</button>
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
                <label [formGroupName]="index">
                  Opción {{ optionLetter(index) }}
                  <input formControlName="text" />
                  <span>
                    <input type="radio" name="correctOption" [checked]="option.controls.isCorrect.value" (change)="markCorrect(index)" />
                    Correcta
                  </span>
                </label>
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
export class CourseAssessmentPage {
  private readonly http = inject(HttpClient);
  private readonly route = inject(ActivatedRoute);
  private readonly router = inject(Router);
  private readonly auth = inject(AuthService);
  private readonly queryClient = inject(QueryClient);
  private readonly alerts = inject(AlertService);
  readonly courseId = signal(this.route.snapshot.paramMap.get('id') ?? '');
  readonly assessmentId = signal(this.route.snapshot.paramMap.get('assessmentId') ?? '');
  readonly taking = signal(false);
  readonly gradeOpen = signal(true);
  readonly questionOpen = signal(false);
  readonly editingQuestionId = signal<string | null>(null);
  readonly questionIndex = signal(0);
  readonly answers = signal<Record<string, { selectedOptionId: string | null; textAnswer: string; fileUrl: string; fileName: string }>>({});
  readonly grades = signal<Record<string, Record<string, number>>>({});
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
      this.taking.set(true);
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
    const attempt = this.detailQuery.data()?.attempt;
    if (attempt) {
      this.loadAnswers(attempt);
      this.taking.set(true);
      return;
    }
    this.startMutation.mutate();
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

  async saveAnswers(): Promise<void> {
    const attempt = this.detailQuery.data()?.attempt;
    if (!attempt) {
      return;
    }
    await lastValueFrom(
      this.http.put(`/api/admin/academic/courses/${this.courseId()}/assessments/${this.assessmentId()}/attempts/${attempt.id}`, this.answerPayload()),
    );
    await this.refresh();
    await this.alerts.success('La respuesta quedó guardada.');
  }

  async submitAttempt(): Promise<void> {
    const attempt = this.detailQuery.data()?.attempt;
    if (!attempt) {
      return;
    }
    await lastValueFrom(
      this.http.put(`/api/admin/academic/courses/${this.courseId()}/assessments/${this.assessmentId()}/attempts/${attempt.id}`, this.answerPayload()),
    );
    await lastValueFrom(
      this.http.post(`/api/admin/academic/courses/${this.courseId()}/assessments/${this.assessmentId()}/attempts/${attempt.id}/submit`, {}),
    );
    await this.refresh();
    await this.alerts.success('La evaluación quedó enviada.');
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
  }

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
