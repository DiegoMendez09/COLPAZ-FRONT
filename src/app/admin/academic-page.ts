import { Component, computed, inject, signal } from '@angular/core';
import { HttpClient } from '@angular/common/http';
import { FormControl, FormGroup, ReactiveFormsModule, Validators } from '@angular/forms';
import { Router, RouterLink } from '@angular/router';
import { injectMutation, injectQuery, QueryClient } from '@tanstack/angular-query';
import { lastValueFrom } from 'rxjs';
import { AcademicStructure, CourseListItem } from '../core/models';
import { AlertService } from '../core/alert.service';
import { AuthService } from '../core/auth.service';
import { CampusScopeStore } from '../core/campus-scope.store';
import { AppModal } from '../shared/app-modal';
import { DataTable, TableActionEvent, TableColumn, TableRow } from '../shared/data-table';

@Component({
  selector: 'app-academic-page',
  imports: [RouterLink, DataTable, AppModal, ReactiveFormsModule],
  template: `
    <header [class]="isCampusView() ? 'moodle-hero' : 'admin-page-head'">
      <h1>{{ isCampusView() ? 'Mis cursos' : 'Área académica' }}</h1>
      <p>{{ isCampusView() ? 'Entre a cada curso para ver materiales, anuncios y actividades.' : 'Grados, grupos, cursos y matrículas de la sede seleccionada.' }}</p>
      <p><a [routerLink]="scheduleLink()">Ver horario semanal</a></p>
    </header>

    @if (isCampusView()) {
      <section class="moodle-cards">
        @for (course of coursesQuery.data() ?? []; track course.id) {
          <article class="moodle-course">
            <div class="moodle-course-head">
              <i class="fa-solid fa-graduation-cap" aria-hidden="true"></i>
              <h2>{{ course.title }}</h2>
            </div>
            <p>{{ course.summary }}</p>
            <p class="muted">{{ course.groupName }} · {{ course.teacherName }}</p>
            <a [routerLink]="['/campus/courses', course.id]" class="btn">Entrar al curso</a>
          </article>
        } @empty {
          <p>No hay cursos asignados.</p>
        }
      </section>
    } @else if (structureQuery.data(); as data) {
      <section class="admin-board stack">
        <div class="admin-toolbar">
          <h2>Grados</h2>
          @if (canManage()) {
            <button type="button" class="btn-add" (click)="startGrade()">
              <i class="fa-solid fa-plus" aria-hidden="true"></i>
              Agregar grado
            </button>
          }
        </div>
        <p>Niveles: {{ levelNames(data) }}</p>
        <app-data-table
          caption="Grados académicos"
          [columns]="gradeColumns"
          [rows]="gradeRows()"
          emptyText="No hay grados."
          (actionClick)="onGradeAction($event)"
        />
      </section>
      <section class="admin-board stack" style="margin-top: 1.2rem;">
        <div class="admin-toolbar">
          <h2>Grupos por sede</h2>
          @if (canManage()) {
            <button type="button" class="btn-add" (click)="startGroup()">
              <i class="fa-solid fa-plus" aria-hidden="true"></i>
              Agregar grupo
            </button>
          }
        </div>
        <app-data-table
          caption="Grupos por grado"
          [columns]="groupColumns"
          [rows]="groupRows()"
          emptyText="No hay grupos."
          (actionClick)="onGroupAction($event)"
        />
      </section>
      <section class="admin-board stack" style="margin-top: 1.2rem;">
        <h2>Asignaturas y docentes</h2>
        <app-data-table caption="Asignaciones docentes" [columns]="assignmentColumns" [rows]="assignmentRows()" emptyText="No hay asignaciones docentes." />
      </section>
      <section class="admin-board stack" style="margin-top: 1.2rem;">
        <h2>Matrículas</h2>
        <app-data-table caption="Estudiantes matriculados" [columns]="enrollmentColumns" [rows]="enrollmentRows()" emptyText="No hay matrículas." />
      </section>
    }

    @if (!isCampusView()) {
      <section class="admin-board" style="margin-top: 1.2rem;">
        <h2>Cursos</h2>
        <app-data-table
          caption="Cursos disponibles"
          [columns]="courseColumns"
          [rows]="courseRows()"
          emptyText="No hay cursos disponibles para su rol."
          (actionClick)="openCourse($event)"
        />
      </section>
    }

    <app-modal [open]="gradeOpen()" [title]="editingGradeId() ? 'Editar grado' : 'Nuevo grado'" (closed)="gradeOpen.set(false)">
      <form class="form-grid" [formGroup]="gradeForm" (ngSubmit)="saveGrade()">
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
        <div class="toolbar-actions">
          <button type="submit" [disabled]="gradeForm.invalid">Guardar grado</button>
          <button type="button" class="btn-secondary" (click)="gradeOpen.set(false)">Cancelar</button>
        </div>
      </form>
    </app-modal>

    <app-modal [open]="groupOpen()" [title]="editingGroupId() ? 'Editar grupo' : 'Nuevo grupo'" (closed)="groupOpen.set(false)">
      <form class="form-grid" [formGroup]="groupForm" (ngSubmit)="saveGroup()">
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
        <div class="toolbar-actions">
          <button type="submit" [disabled]="groupForm.invalid">Guardar grupo</button>
          <button type="button" class="btn-secondary" (click)="groupOpen.set(false)">Cancelar</button>
        </div>
      </form>
    </app-modal>
  `,
})
export class AcademicPage {
  private readonly http = inject(HttpClient);
  private readonly router = inject(Router);
  private readonly queryClient = inject(QueryClient);
  private readonly alerts = inject(AlertService);
  private readonly auth = inject(AuthService);
  readonly scope = inject(CampusScopeStore);
  readonly gradeOpen = signal(false);
  readonly groupOpen = signal(false);
  readonly editingGradeId = signal<string | null>(null);
  readonly editingGroupId = signal<string | null>(null);
  readonly gradeColumns: TableColumn[] = [
    { key: 'name', header: 'Grado' },
    { key: 'level', header: 'Nivel' },
    { key: 'order', header: 'Orden' },
  ];
  readonly groupColumns: TableColumn[] = [
    { key: 'campus', header: 'Sede' },
    { key: 'grade', header: 'Grado' },
    { key: 'group', header: 'Grupo' },
  ];
  readonly assignmentColumns: TableColumn[] = [
    { key: 'subject', header: 'Asignatura' },
    { key: 'group', header: 'Grupo' },
    { key: 'teacher', header: 'Docente' },
  ];
  readonly enrollmentColumns: TableColumn[] = [
    { key: 'student', header: 'Estudiante' },
    { key: 'group', header: 'Grupo' },
  ];
  readonly courseColumns: TableColumn[] = [
    { key: 'title', header: 'Curso' },
    { key: 'group', header: 'Grupo' },
    { key: 'teacher', header: 'Docente' },
    { key: 'summary', header: 'Resumen' },
  ];
  readonly gradeForm = new FormGroup({
    academicLevelId: new FormControl('', { nonNullable: true, validators: [Validators.required] }),
    name: new FormControl('', { nonNullable: true, validators: [Validators.required] }),
    order: new FormControl(0, { nonNullable: true, validators: [Validators.required] }),
  });
  readonly groupForm = new FormGroup({
    campusId: new FormControl('', { nonNullable: true, validators: [Validators.required] }),
    gradeId: new FormControl('', { nonNullable: true, validators: [Validators.required] }),
    name: new FormControl('', { nonNullable: true, validators: [Validators.required] }),
  });
  readonly structureQuery = injectQuery(() => ({
    queryKey: ['admin-structure', this.scope.selectedCampusId()],
    queryFn: () => lastValueFrom(this.http.get<AcademicStructure>(`/api/admin/academic/structure${this.scope.campusQuery()}`)),
  }));
  readonly coursesQuery = injectQuery(() => ({
    queryKey: ['admin-courses', this.scope.selectedCampusId()],
    queryFn: () => lastValueFrom(this.http.get<CourseListItem[]>(`/api/admin/academic/courses${this.scope.campusQuery()}`)),
  }));
  readonly gradeMutation = injectMutation(() => ({
    mutationFn: () => {
      const body = this.gradeForm.getRawValue();
      const id = this.editingGradeId();
      return id
        ? lastValueFrom(this.http.put(`/api/admin/academic/grades/${id}`, body))
        : lastValueFrom(this.http.post('/api/admin/academic/grades', body));
    },
    onSuccess: async () => {
      this.gradeOpen.set(false);
      await this.refreshAcademic();
      await this.alerts.success('El grado quedó guardado.');
    },
    onError: async (error: unknown) => this.showError(error, 'No fue posible guardar el grado.'),
  }));
  readonly groupMutation = injectMutation(() => ({
    mutationFn: () => {
      const body = this.groupForm.getRawValue();
      const id = this.editingGroupId();
      return id
        ? lastValueFrom(this.http.put(`/api/admin/academic/groups/${id}`, body))
        : lastValueFrom(this.http.post('/api/admin/academic/groups', body));
    },
    onSuccess: async () => {
      this.groupOpen.set(false);
      await this.refreshAcademic();
      await this.alerts.success('El grupo quedó guardado.');
    },
    onError: async (error: unknown) => this.showError(error, 'No fue posible guardar el grupo.'),
  }));
  readonly gradeRows = computed<TableRow[]>(() => {
    const data = this.structureQuery.data();
    if (!data) {
      return [];
    }
    return data.grades.map((grade) => ({
      id: grade.id,
      cells: {
        name: grade.name,
        level: data.levels.find((level) => level.id === grade.academicLevelId)?.name ?? 'Nivel',
        order: String(grade.order),
      },
      actions: this.canManage()
        ? [
            { id: 'edit', label: 'Editar grado', icon: 'fa-solid fa-pen', tone: 'edit' as const },
            { id: 'delete', label: 'Eliminar grado', icon: 'fa-solid fa-trash', tone: 'delete' as const },
          ]
        : [],
    }));
  });
  readonly groupRows = computed<TableRow[]>(() => {
    const data = this.structureQuery.data();
    if (!data) {
      return [];
    }
    return data.groups.map((group) => ({
      id: group.id,
      cells: {
        campus: this.scope.campuses().find((campus) => campus.id === group.campusId)?.name ?? 'Sede',
        grade: data.grades.find((grade) => grade.id === group.gradeId)?.name ?? 'Grado',
        group: group.name,
      },
      actions: this.canManage()
        ? [
            { id: 'edit', label: 'Editar grupo', icon: 'fa-solid fa-pen', tone: 'edit' as const },
            { id: 'delete', label: 'Eliminar grupo', icon: 'fa-solid fa-trash', tone: 'delete' as const },
          ]
        : [],
    }));
  });
  readonly assignmentRows = computed<TableRow[]>(() =>
    (this.structureQuery.data()?.assignments ?? []).map((assignment) => ({
      id: assignment.id,
      cells: {
        subject: assignment.subjectName,
        group: assignment.groupName,
        teacher: assignment.teacherName,
      },
    })),
  );
  readonly enrollmentRows = computed<TableRow[]>(() =>
    (this.structureQuery.data()?.enrollments ?? []).map((enrollment) => ({
      id: enrollment.id,
      cells: {
        student: enrollment.studentName,
        group: enrollment.groupName,
      },
    })),
  );
  readonly courseRows = computed<TableRow[]>(() =>
    (this.coursesQuery.data() ?? []).map((course) => ({
      id: course.id,
      cells: {
        title: course.title,
        group: course.groupName,
        teacher: course.teacherName,
        summary: course.summary,
      },
      actions: [{ id: 'open', label: 'Abrir curso', icon: 'fa-solid fa-arrow-up-right-from-square', tone: 'edit' }],
    })),
  );

  canManage(): boolean {
    return this.auth.hasAnyRole(['Coordinador', 'Rector']);
  }

  campusOptions(): { id: string; name: string }[] {
    const selected = this.scope.queryCampusId();
    const campuses = this.scope.campuses();
    if (selected) {
      return campuses.filter((campus) => campus.id === selected);
    }
    return campuses;
  }

  startGrade(): void {
    this.editingGradeId.set(null);
    this.gradeForm.reset({ academicLevelId: '', name: '', order: 0 });
    this.gradeOpen.set(true);
  }

  startGroup(): void {
    this.editingGroupId.set(null);
    this.groupForm.reset({
      campusId: this.scope.queryCampusId() ?? this.auth.currentUser()?.campusId ?? '',
      gradeId: '',
      name: '',
    });
    this.groupOpen.set(true);
  }

  saveGrade(): void {
    this.gradeMutation.mutate();
  }

  saveGroup(): void {
    this.groupMutation.mutate();
  }

  async onGradeAction(event: TableActionEvent): Promise<void> {
    const grade = (this.structureQuery.data()?.grades ?? []).find((item) => item.id === event.rowId);
    if (!grade) {
      return;
    }
    if (event.actionId === 'edit') {
      this.editingGradeId.set(grade.id);
      this.gradeForm.setValue({ academicLevelId: grade.academicLevelId, name: grade.name, order: grade.order });
      this.gradeOpen.set(true);
      return;
    }
    if (event.actionId === 'delete') {
      const confirmed = await this.alerts.confirmDelete('El grado se eliminará si no tiene grupos.');
      if (confirmed) {
        try {
          await lastValueFrom(this.http.delete(`/api/admin/academic/grades/${grade.id}`));
          await this.refreshAcademic();
          await this.alerts.success('El grado quedó eliminado.');
        } catch (error: unknown) {
          await this.showError(error, 'No fue posible eliminar el grado.');
        }
      }
    }
  }

  async onGroupAction(event: TableActionEvent): Promise<void> {
    const group = (this.structureQuery.data()?.groups ?? []).find((item) => item.id === event.rowId);
    if (!group) {
      return;
    }
    if (event.actionId === 'edit') {
      this.editingGroupId.set(group.id);
      this.groupForm.setValue({ campusId: group.campusId, gradeId: group.gradeId, name: group.name });
      this.groupOpen.set(true);
      return;
    }
    if (event.actionId === 'delete') {
      const confirmed = await this.alerts.confirmDelete('El grupo se eliminará si no tiene matrículas, docentes, horario, cursos o convenio SENA.');
      if (confirmed) {
        try {
          await lastValueFrom(this.http.delete(`/api/admin/academic/groups/${group.id}`));
          await this.refreshAcademic();
          await this.alerts.success('El grupo quedó eliminado.');
        } catch (error: unknown) {
          await this.showError(error, 'No fue posible eliminar el grupo.');
        }
      }
    }
  }

  openCourse(event: TableActionEvent): void {
    const base = this.router.url.startsWith('/campus') ? '/campus/courses' : '/admin/courses';
    void this.router.navigate([base, event.rowId]);
  }

  scheduleLink(): string {
    return this.router.url.startsWith('/campus') ? '/campus/schedule' : '/admin/schedule';
  }

  isCampusView(): boolean {
    return this.router.url.startsWith('/campus');
  }

  levelNames(data: AcademicStructure): string {
    return data.levels.map((level) => level.name).join(', ');
  }

  private async refreshAcademic(): Promise<void> {
    await this.queryClient.invalidateQueries({ queryKey: ['admin-structure'] });
    await this.queryClient.invalidateQueries({ queryKey: ['admin-sena-catalog'] });
  }

  private async showError(error: unknown, fallback: string): Promise<void> {
    const message = (error as { error?: { message?: string } })?.error?.message;
    await this.alerts.error(message || fallback);
  }
}
