import { Component, inject, signal } from '@angular/core';
import { HttpClient } from '@angular/common/http';
import { FormControl, FormGroup, ReactiveFormsModule } from '@angular/forms';
import { ActivatedRoute, Router, RouterLink } from '@angular/router';
import { injectMutation, injectQuery, QueryClient } from '@tanstack/angular-query';
import { lastValueFrom } from 'rxjs';
import { AcademicStructure, CourseListItem } from '../core/models';
import { AlertService } from '../core/alert.service';
import { CampusScopeStore } from '../core/campus-scope.store';
import { AppModal } from '../shared/app-modal';
import { DataTable, TableActionEvent, TableColumn, TableRow } from '../shared/data-table';

type AcademicCrudKind = 'levels' | 'grades' | 'groups' | 'subjects' | 'assignments' | 'enrollments' | 'courses';

interface AcademicPerson {
  id: string;
  displayName: string;
  role: string;
  campusId: string | null;
  teachingLevel: string | null;
}

@Component({
  selector: 'app-academic-crud-page',
  imports: [ReactiveFormsModule, DataTable, AppModal, RouterLink],
  template: `
    <header class="admin-page-head">
      <h1>{{ title() }}</h1>
      <p>{{ description() }}</p>
      <p><a routerLink="/admin/academic">Volver al área académica</a></p>
    </header>
    <section class="admin-board">
      <div class="admin-toolbar">
        <button type="button" class="btn-add" (click)="startCreate()">
          <i class="fa-solid fa-plus" aria-hidden="true"></i>
          Agregar
        </button>
      </div>
      <app-data-table
        [caption]="title()"
        [columns]="columns()"
        [rows]="rows()"
        emptyText="No hay registros."
        (actionClick)="onAction($event)"
      />
    </section>
    <app-modal [open]="formOpen()" [title]="editingId() ? 'Editar registro' : 'Nuevo registro'" (closed)="formOpen.set(false)">
      <form class="form-grid" [formGroup]="form" (ngSubmit)="save()">
        @if (kind() === 'levels' || kind() === 'subjects') {
          <label>Nombre <input formControlName="name" /></label>
          <label>Código <input formControlName="code" /></label>
        }
        @if (kind() === 'grades') {
          <label>Nivel
            <select formControlName="academicLevelId">
              <option value="">Seleccione</option>
              @for (level of structureQuery.data()?.levels ?? []; track level.id) {
                <option [value]="level.id">{{ level.name }}</option>
              }
            </select>
          </label>
          <label>Nombre <input formControlName="name" /></label>
          <label>Orden <input type="number" formControlName="order" /></label>
        }
        @if (kind() === 'groups') {
          <label>Sede
            <select formControlName="campusId">
              <option value="">Seleccione</option>
              @for (campus of campusOptions(); track campus.id) {
                <option [value]="campus.id">{{ campus.name }}</option>
              }
            </select>
          </label>
          <label>Grado
            <select formControlName="gradeId">
              <option value="">Seleccione</option>
              @for (grade of structureQuery.data()?.grades ?? []; track grade.id) {
                <option [value]="grade.id">{{ grade.name }}</option>
              }
            </select>
          </label>
          <label>Nombre <input formControlName="name" /></label>
        }
        @if (kind() === 'assignments' || kind() === 'courses') {
          <label>Grupo
            <select formControlName="schoolGroupId">
              <option value="">Seleccione</option>
              @for (group of structureQuery.data()?.groups ?? []; track group.id) {
                <option [value]="group.id">{{ group.name }}</option>
              }
            </select>
          </label>
          <label>Asignatura
            <select formControlName="subjectId">
              <option value="">Seleccione</option>
              @for (subject of structureQuery.data()?.subjects ?? []; track subject.id) {
                <option [value]="subject.id">{{ subject.name }}</option>
              }
            </select>
          </label>
          <label>Docente
            <select formControlName="teacherUserId">
              <option value="">Seleccione</option>
              @for (teacher of teachers(); track teacher.id) {
                <option [value]="teacher.id">{{ teacher.displayName }}</option>
              }
            </select>
          </label>
        }
        @if (kind() === 'courses') {
          <label>Título <input formControlName="title" /></label>
          <label>Año lectivo <input type="number" min="2020" formControlName="schoolYear" /></label>
          <label>Resumen <textarea formControlName="summary"></textarea></label>
        }
        @if (kind() === 'enrollments') {
          <label>Estudiante
            <select formControlName="studentUserId">
              <option value="">Seleccione</option>
              @for (student of students(); track student.id) {
                <option [value]="student.id">{{ student.displayName }}</option>
              }
            </select>
          </label>
          <label>Grupo
            <select formControlName="schoolGroupId">
              <option value="">Seleccione</option>
              @for (group of structureQuery.data()?.groups ?? []; track group.id) {
                <option [value]="group.id">{{ group.name }}</option>
              }
            </select>
          </label>
          <label>Fecha <input type="date" formControlName="enrolledOn" /></label>
        }
        <div class="toolbar-actions">
          <button type="submit">Guardar</button>
          <button type="button" class="btn-secondary" (click)="formOpen.set(false)">Cancelar</button>
        </div>
      </form>
    </app-modal>
  `,
})
export class AcademicCrudPage {
  private readonly http = inject(HttpClient);
  private readonly route = inject(ActivatedRoute);
  private readonly router = inject(Router);
  private readonly queryClient = inject(QueryClient);
  private readonly alerts = inject(AlertService);
  readonly scope = inject(CampusScopeStore);
  readonly formOpen = signal(false);
  readonly editingId = signal<string | null>(null);
  readonly kind = signal<AcademicCrudKind>('grades');
  readonly form = new FormGroup({
    name: new FormControl('', { nonNullable: true }),
    code: new FormControl('', { nonNullable: true }),
    academicLevelId: new FormControl('', { nonNullable: true }),
    order: new FormControl(0, { nonNullable: true }),
    campusId: new FormControl('', { nonNullable: true }),
    gradeId: new FormControl('', { nonNullable: true }),
    schoolGroupId: new FormControl('', { nonNullable: true }),
    subjectId: new FormControl('', { nonNullable: true }),
    teacherUserId: new FormControl('', { nonNullable: true }),
    studentUserId: new FormControl('', { nonNullable: true }),
    enrolledOn: new FormControl('', { nonNullable: true }),
    title: new FormControl('', { nonNullable: true }),
    summary: new FormControl('', { nonNullable: true }),
    schoolYear: new FormControl(new Date().getFullYear(), { nonNullable: true }),
  });
  readonly structureQuery = injectQuery(() => ({
    queryKey: ['admin-structure', this.scope.selectedCampusId()],
    queryFn: () => lastValueFrom(this.http.get<AcademicStructure>(`/api/admin/academic/structure${this.scope.campusQuery()}`)),
  }));
  readonly coursesQuery = injectQuery(() => ({
    queryKey: ['admin-courses', this.scope.selectedCampusId()],
    queryFn: () => lastValueFrom(this.http.get<CourseListItem[]>(`/api/admin/academic/courses${this.scope.campusQuery()}`)),
  }));
  readonly peopleQuery = injectQuery(() => ({
    queryKey: ['admin-academic-people', this.scope.selectedCampusId()],
    queryFn: () => lastValueFrom(this.http.get<AcademicPerson[]>(`/api/admin/academic/people${this.scope.campusQuery()}`)),
  }));
  readonly saveMutation = injectMutation(() => ({
    mutationFn: () => this.persist(),
    onSuccess: async () => {
      this.formOpen.set(false);
      await this.refresh();
      await this.alerts.success('El registro quedó guardado.');
    },
    onError: async (error: unknown) => this.showError(error, 'No fue posible guardar el registro.'),
  }));

  constructor() {
    this.route.data.subscribe((data) => {
      this.kind.set((data['crud'] as AcademicCrudKind) ?? 'grades');
      this.formOpen.set(false);
    });
  }

  title(): string {
    const titles: Record<AcademicCrudKind, string> = {
      levels: 'Niveles académicos',
      grades: 'Grados',
      groups: 'Grupos',
      subjects: 'Asignaturas',
      assignments: 'Asignaciones docentes',
      enrollments: 'Matrículas',
      courses: 'Cursos',
    };
    return titles[this.kind()];
  }

  description(): string {
    return 'Cree, edite o elimine registros. Los selectores usan la sede activa y los grados dinámicos.';
  }

  columns(): TableColumn[] {
    const map: Record<AcademicCrudKind, TableColumn[]> = {
      levels: [
        { key: 'name', header: 'Nivel' },
        { key: 'code', header: 'Código' },
      ],
      grades: [
        { key: 'name', header: 'Grado' },
        { key: 'level', header: 'Nivel' },
        { key: 'order', header: 'Orden' },
      ],
      groups: [
        { key: 'campus', header: 'Sede' },
        { key: 'grade', header: 'Grado' },
        { key: 'group', header: 'Grupo' },
      ],
      subjects: [
        { key: 'name', header: 'Asignatura' },
        { key: 'code', header: 'Código' },
      ],
      assignments: [
        { key: 'teacher', header: 'Docente' },
        { key: 'subject', header: 'Asignatura' },
        { key: 'group', header: 'Grupo' },
      ],
      enrollments: [
        { key: 'student', header: 'Estudiante' },
        { key: 'group', header: 'Grupo' },
        { key: 'date', header: 'Fecha' },
      ],
      courses: [
        { key: 'title', header: 'Curso' },
        { key: 'year', header: 'Año' },
        { key: 'group', header: 'Grupo' },
        { key: 'teacher', header: 'Docente' },
        { key: 'status', header: 'Estado', kind: 'status' },
        { key: 'summary', header: 'Resumen' },
      ],
    };
    return map[this.kind()];
  }

  rows(): TableRow[] {
    const data = this.structureQuery.data();
    const actions = [
      { id: 'edit', label: 'Editar', icon: 'fa-solid fa-pen', tone: 'edit' as const },
      { id: 'delete', label: 'Eliminar', icon: 'fa-solid fa-trash', tone: 'delete' as const },
    ];
    if (this.kind() === 'courses') {
      return (this.coursesQuery.data() ?? []).map((course) => ({
        id: course.id,
        cells: {
          title: course.title,
          year: String(course.schoolYear),
          group: course.groupName,
          teacher: course.teacherName,
          status: course.isArchived ? 'Archivado' : 'Activo',
          summary: course.summary,
        },
        statuses: {
          status: { label: course.isArchived ? 'Archivado' : 'Activo', tone: course.isArchived ? 'off' : 'ok' },
        },
        actions: [
          { id: 'open', label: 'Abrir curso', icon: 'fa-solid fa-arrow-up-right-from-square', tone: 'edit' as const },
          ...actions,
        ],
      }));
    }
    if (!data) {
      return [];
    }
    if (this.kind() === 'levels') {
      return data.levels.map((level) => ({ id: level.id, cells: { name: level.name, code: level.code ?? '' }, actions }));
    }
    if (this.kind() === 'grades') {
      return data.grades.map((grade) => ({
        id: grade.id,
        cells: {
          name: grade.name,
          level: data.levels.find((level) => level.id === grade.academicLevelId)?.name ?? 'Nivel',
          order: String(grade.order),
        },
        actions,
      }));
    }
    if (this.kind() === 'groups') {
      return data.groups.map((group) => ({
        id: group.id,
        cells: {
          campus: this.scope.campuses().find((campus) => campus.id === group.campusId)?.name ?? 'Sede',
          grade: data.grades.find((grade) => grade.id === group.gradeId)?.name ?? 'Grado',
          group: group.name,
        },
        actions,
      }));
    }
    if (this.kind() === 'subjects') {
      return data.subjects.map((subject) => ({ id: subject.id, cells: { name: subject.name, code: subject.code ?? '' }, actions }));
    }
    if (this.kind() === 'assignments') {
      return data.assignments.map((assignment) => ({
        id: assignment.id,
        cells: { teacher: assignment.teacherName, subject: assignment.subjectName, group: assignment.groupName },
        actions,
      }));
    }
    return data.enrollments.map((enrollment) => ({
      id: enrollment.id,
      cells: { student: enrollment.studentName, group: enrollment.groupName, date: enrollment.enrolledOn },
      actions,
    }));
  }

  teachers(): AcademicPerson[] {
    return (this.peopleQuery.data() ?? []).filter((person) => person.role === 'Profesor');
  }

  students(): AcademicPerson[] {
    return (this.peopleQuery.data() ?? []).filter((person) => person.role === 'Estudiante');
  }

  campusOptions(): { id: string; name: string }[] {
    const selected = this.scope.queryCampusId();
    const campuses = this.scope.campuses();
    return selected ? campuses.filter((campus) => campus.id === selected) : campuses;
  }

  startCreate(): void {
    this.editingId.set(null);
    this.form.reset({
      name: '',
      code: '',
      academicLevelId: '',
      order: 0,
      campusId: this.scope.queryCampusId() ?? '',
      gradeId: '',
      schoolGroupId: '',
      subjectId: '',
      teacherUserId: '',
      studentUserId: '',
      enrolledOn: new Date().toISOString().slice(0, 10),
      title: '',
      summary: '',
      schoolYear: new Date().getFullYear() + 1,
    });
    this.formOpen.set(true);
  }

  save(): void {
    this.saveMutation.mutate();
  }

  async onAction(event: TableActionEvent): Promise<void> {
    if (event.actionId === 'open') {
      void this.router.navigate(['/admin/courses', event.rowId]);
      return;
    }
    if (event.actionId === 'edit') {
      this.fillForm(event.rowId);
      return;
    }
    if (event.actionId === 'delete') {
      const confirmed = await this.alerts.confirmDelete('El registro se eliminará si no está en uso.');
      if (!confirmed) {
        return;
      }
      try {
        await lastValueFrom(this.http.delete(`${this.endpoint()}/${event.rowId}`));
        await this.refresh();
        await this.alerts.success('El registro quedó eliminado.');
      } catch (error: unknown) {
        await this.showError(error, 'No fue posible eliminar el registro.');
      }
    }
  }

  private fillForm(id: string): void {
    const data = this.structureQuery.data();
    this.editingId.set(id);
    if (this.kind() === 'levels') {
      const level = data?.levels.find((item) => item.id === id);
      this.form.patchValue({ name: level?.name ?? '', code: level?.code ?? '' });
    }
    if (this.kind() === 'grades') {
      const grade = data?.grades.find((item) => item.id === id);
      this.form.patchValue({ academicLevelId: grade?.academicLevelId ?? '', name: grade?.name ?? '', order: grade?.order ?? 0 });
    }
    if (this.kind() === 'groups') {
      const group = data?.groups.find((item) => item.id === id);
      this.form.patchValue({ campusId: group?.campusId ?? '', gradeId: group?.gradeId ?? '', name: group?.name ?? '' });
    }
    if (this.kind() === 'subjects') {
      const subject = data?.subjects.find((item) => item.id === id);
      this.form.patchValue({ name: subject?.name ?? '', code: subject?.code ?? '' });
    }
    if (this.kind() === 'assignments') {
      const assignment = data?.assignments.find((item) => item.id === id);
      this.form.patchValue({
        teacherUserId: assignment?.teacherUserId ?? '',
        subjectId: assignment?.subjectId ?? '',
        schoolGroupId: assignment?.schoolGroupId ?? '',
      });
    }
    if (this.kind() === 'enrollments') {
      const enrollment = data?.enrollments.find((item) => item.id === id);
      this.form.patchValue({
        studentUserId: enrollment?.studentUserId ?? '',
        schoolGroupId: enrollment?.schoolGroupId ?? '',
        enrolledOn: enrollment?.enrolledOn ?? '',
      });
    }
    if (this.kind() === 'courses') {
      const course = (this.coursesQuery.data() ?? []).find((item) => item.id === id);
      this.form.patchValue({
        title: course?.title ?? '',
        summary: course?.summary ?? '',
        schoolGroupId: course?.schoolGroupId ?? '',
        teacherUserId: course?.teacherUserId ?? '',
        subjectId: course?.subjectId ?? '',
        schoolYear: course?.schoolYear ?? new Date().getFullYear(),
      });
    }
    this.formOpen.set(true);
  }

  private persist() {
    const raw = this.form.getRawValue();
    const id = this.editingId();
    const url = id ? `${this.endpoint()}/${id}` : this.endpoint();
    const body = this.body(raw);
    return id ? lastValueFrom(this.http.put(url, body)) : lastValueFrom(this.http.post(url, body));
  }

  private body(raw: ReturnType<typeof this.form.getRawValue>): object {
    if (this.kind() === 'levels' || this.kind() === 'subjects') {
      return { name: raw.name, code: raw.code };
    }
    if (this.kind() === 'grades') {
      return { academicLevelId: raw.academicLevelId, name: raw.name, order: Number(raw.order) };
    }
    if (this.kind() === 'groups') {
      return { gradeId: raw.gradeId, campusId: raw.campusId, name: raw.name };
    }
    if (this.kind() === 'assignments') {
      return { teacherUserId: raw.teacherUserId, subjectId: raw.subjectId, schoolGroupId: raw.schoolGroupId };
    }
    if (this.kind() === 'enrollments') {
      return { studentUserId: raw.studentUserId, schoolGroupId: raw.schoolGroupId, enrolledOn: raw.enrolledOn };
    }
    return {
      subjectId: raw.subjectId,
      schoolGroupId: raw.schoolGroupId,
      teacherUserId: raw.teacherUserId,
      title: raw.title,
      summary: raw.summary,
      schoolYear: Number(raw.schoolYear),
    };
  }

  private endpoint(): string {
    const map: Record<AcademicCrudKind, string> = {
      levels: '/api/admin/academic/levels',
      grades: '/api/admin/academic/grades',
      groups: '/api/admin/academic/groups',
      subjects: '/api/admin/academic/subjects',
      assignments: '/api/admin/academic/assignments',
      enrollments: '/api/admin/academic/enrollments',
      courses: '/api/admin/academic/courses',
    };
    return map[this.kind()];
  }

  private async refresh(): Promise<void> {
    await this.queryClient.invalidateQueries({ queryKey: ['admin-structure'] });
    await this.queryClient.invalidateQueries({ queryKey: ['admin-courses'] });
    await this.queryClient.invalidateQueries({ queryKey: ['admin-sena-catalog'] });
  }

  private async showError(error: unknown, fallback: string): Promise<void> {
    const message = (error as { error?: { message?: string } })?.error?.message;
    await this.alerts.error(message || fallback);
  }
}
