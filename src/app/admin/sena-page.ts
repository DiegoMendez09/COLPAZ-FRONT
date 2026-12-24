import { Component, computed, inject, signal } from '@angular/core';
import { HttpClient } from '@angular/common/http';
import { FormControl, FormGroup, ReactiveFormsModule, Validators } from '@angular/forms';
import { injectMutation, injectQuery, QueryClient } from '@tanstack/angular-query';
import { lastValueFrom } from 'rxjs';
import { AuthService } from '../core/auth.service';
import { AlertService } from '../core/alert.service';
import { CampusScopeStore } from '../core/campus-scope.store';
import { SenaAssignmentItem, SenaCatalog, SenaInstructorItem, SenaProgramItem, UserListItem } from '../core/models';
import { AppModal } from '../shared/app-modal';
import { DataTable, TableActionEvent, TableColumn, TableRow } from '../shared/data-table';

@Component({
  selector: 'app-sena-page',
  imports: [ReactiveFormsModule, DataTable, AppModal],
  template: `
    <header class="admin-page-head">
      <h1>Convenio SENA</h1>
      <p>Cada sede que no es de primaria puede tener su propio técnico. La sede principal ofrece instalaciones eléctricas en baja tensión. Otras sedes pueden manejar convenios distintos, como técnico en economía. El docente de secundaria acompaña al instructor SENA. En once hay acompañamiento de tesis y un jurado distinto. Al año siguiente rotan.</p>
    </header>
    <section class="admin-board">
      <div class="admin-toolbar">
        <h2>Convenios por sede</h2>
        @if (canManage()) {
          <button type="button" class="btn-add" (click)="startProgram()">
            <i class="fa-solid fa-plus" aria-hidden="true"></i>
            Agregar convenio
          </button>
        }
      </div>
      <app-data-table
        caption="Convenios SENA por sede"
        [columns]="programColumns"
        [rows]="programRows()"
        emptyText="No hay convenios SENA."
        (actionClick)="onProgramAction($event)"
      />
    </section>
    <section class="admin-board" style="margin-top: 1.2rem;">
      <div class="admin-toolbar">
        <h2>Instructores SENA</h2>
        @if (canManage()) {
          <button type="button" class="btn-add" (click)="startInstructor()">
            <i class="fa-solid fa-plus" aria-hidden="true"></i>
            Agregar instructor
          </button>
        }
      </div>
      <app-data-table
        caption="Instructores SENA"
        [columns]="instructorColumns"
        [rows]="instructorRows()"
        emptyText="No hay instructores SENA."
        (actionClick)="onInstructorAction($event)"
      />
    </section>
    <section class="admin-board" style="margin-top: 1.2rem;">
      <div class="admin-toolbar">
        <h2>Asignaciones del convenio</h2>
        @if (canManage()) {
          <button type="button" class="btn-add" (click)="startAssignment()">
            <i class="fa-solid fa-plus" aria-hidden="true"></i>
            Agregar asignación
          </button>
        }
      </div>
      <app-data-table
        caption="Asignaciones del convenio"
        [columns]="assignmentColumns"
        [rows]="assignmentRows()"
        emptyText="No hay asignaciones SENA."
        (actionClick)="onAssignmentAction($event)"
      />
    </section>
    <app-modal [open]="programOpen()" [title]="editingProgramId() ? 'Editar convenio' : 'Nuevo convenio'" (closed)="programOpen.set(false)">
      <form class="form-grid" [formGroup]="programForm" (ngSubmit)="saveProgram()">
        <label>Sede
          <select formControlName="campusId">
            <option value="">Seleccione</option>
            @for (campus of campusOptions(); track campus.id) {
              <option [value]="campus.id">{{ campus.name }}</option>
            }
          </select>
        </label>
        <label>Nombre del técnico <input formControlName="name" /></label>
        <div class="toolbar-actions">
          <button type="submit" [disabled]="programForm.invalid">Guardar convenio</button>
          <button type="button" class="btn-secondary" (click)="programOpen.set(false)">Cancelar</button>
        </div>
      </form>
    </app-modal>
    <app-modal [open]="instructorOpen()" [title]="editingInstructorId() ? 'Editar instructor' : 'Nuevo instructor'" (closed)="instructorOpen.set(false)">
      <form class="form-grid" [formGroup]="instructorForm" (ngSubmit)="saveInstructor()">
        <label>Nombre <input formControlName="fullName" /></label>
        <label>Documento <input formControlName="documentNumber" /></label>
        <div class="toolbar-actions">
          <button type="submit" [disabled]="instructorForm.invalid">Guardar instructor</button>
          <button type="button" class="btn-secondary" (click)="instructorOpen.set(false)">Cancelar</button>
        </div>
      </form>
    </app-modal>
    <app-modal [open]="assignmentOpen()" [title]="editingAssignmentId() ? 'Editar asignación' : 'Nueva asignación'" (closed)="assignmentOpen.set(false)">
      <form class="form-grid" [formGroup]="assignmentForm" (ngSubmit)="saveAssignment()">
        <label>Convenio
          <select formControlName="programId" (change)="onProgramChange()">
            <option value="">Seleccione</option>
            @for (program of programOptions(); track program.id) {
              <option [value]="program.id">{{ program.name }} · {{ program.campusName }}</option>
            }
          </select>
        </label>
        <label>Año <input type="number" formControlName="schoolYear" /></label>
        <label>Grado
          <select formControlName="gradeId" (change)="onGradeChange()">
            <option value="">Seleccione</option>
            @for (grade of gradeOptions(); track grade.id) {
              <option [value]="grade.id">{{ grade.name }}</option>
            }
          </select>
        </label>
        <label>Grupo
          <select formControlName="schoolGroupId">
            <option value="">Seleccione</option>
            @for (group of groupOptions(); track group.id) {
              <option [value]="group.id">{{ group.name }}</option>
            }
          </select>
        </label>
        <label>Instructor SENA
          <select formControlName="instructorId">
            <option value="">Seleccione</option>
            @for (instructor of instructorOptions(); track instructor.id) {
              <option [value]="instructor.id">{{ instructor.fullName }}</option>
            }
          </select>
        </label>
        <label>Docente acompañante
          <select formControlName="accompanyingTeacherId">
            <option value="">Seleccione</option>
            @for (teacher of teacherOptions(); track teacher.id) {
              <option [value]="teacher.id">{{ teacher.displayName }}</option>
            }
          </select>
        </label>
        <label>Jurado
          <select formControlName="juryTeacherId">
            <option value="">Sin jurado</option>
            @for (teacher of teacherOptions(); track teacher.id) {
              <option [value]="teacher.id">{{ teacher.displayName }}</option>
            }
          </select>
        </label>
        @if (catalogQuery.isError()) {
          <p class="alert">No fue posible cargar el catálogo completo. Se usan las listas de instructores y docentes disponibles.</p>
        }
        <label>Rotación <textarea formControlName="notes"></textarea></label>
        <div class="toolbar-actions">
          <button type="submit" [disabled]="assignmentForm.invalid">Guardar asignación</button>
          <button type="button" class="btn-secondary" (click)="assignmentOpen.set(false)">Cancelar</button>
        </div>
      </form>
    </app-modal>
  `,
})
export class SenaPage {
  private readonly http = inject(HttpClient);
  private readonly queryClient = inject(QueryClient);
  private readonly alerts = inject(AlertService);
  readonly auth = inject(AuthService);
  private readonly scope = inject(CampusScopeStore);
  readonly programOpen = signal(false);
  readonly instructorOpen = signal(false);
  readonly assignmentOpen = signal(false);
  readonly editingProgramId = signal<string | null>(null);
  readonly editingInstructorId = signal<string | null>(null);
  readonly editingAssignmentId = signal<string | null>(null);
  readonly programColumns: TableColumn[] = [
    { key: 'campus', header: 'Sede' },
    { key: 'name', header: 'Técnico' },
    { key: 'status', header: 'Estado', kind: 'status' },
  ];
  readonly instructorColumns: TableColumn[] = [
    { key: 'name', header: 'Instructor' },
    { key: 'document', header: 'Documento' },
    { key: 'status', header: 'Estado', kind: 'status' },
  ];
  readonly assignmentColumns: TableColumn[] = [
    { key: 'program', header: 'Convenio' },
    { key: 'campus', header: 'Sede' },
    { key: 'year', header: 'Año' },
    { key: 'group', header: 'Grupo' },
    { key: 'grade', header: 'Grado' },
    { key: 'instructor', header: 'Instructor SENA' },
    { key: 'teacher', header: 'Docente acompañante' },
    { key: 'jury', header: 'Jurado' },
    { key: 'notes', header: 'Rotación' },
  ];
  readonly programForm = new FormGroup({
    campusId: new FormControl('', { nonNullable: true, validators: [Validators.required] }),
    name: new FormControl('', { nonNullable: true, validators: [Validators.required] }),
  });
  readonly instructorForm = new FormGroup({
    fullName: new FormControl('', { nonNullable: true, validators: [Validators.required] }),
    documentNumber: new FormControl('', { nonNullable: true, validators: [Validators.required] }),
  });
  readonly assignmentForm = new FormGroup({
    programId: new FormControl('', { nonNullable: true, validators: [Validators.required] }),
    schoolYear: new FormControl(2026, { nonNullable: true, validators: [Validators.required] }),
    gradeId: new FormControl('', { nonNullable: true, validators: [Validators.required] }),
    schoolGroupId: new FormControl('', { nonNullable: true, validators: [Validators.required] }),
    gradeOrder: new FormControl(10, { nonNullable: true }),
    instructorId: new FormControl('', { nonNullable: true, validators: [Validators.required] }),
    accompanyingTeacherId: new FormControl('', { nonNullable: true, validators: [Validators.required] }),
    juryTeacherId: new FormControl('', { nonNullable: true }),
    notes: new FormControl('', { nonNullable: true, validators: [Validators.required] }),
  });
  readonly programsQuery = injectQuery(() => ({
    queryKey: ['admin-sena-programs'],
    queryFn: () => lastValueFrom(this.http.get<SenaProgramItem[]>('/api/admin/sena/programs')),
  }));
  readonly instructorsQuery = injectQuery(() => ({
    queryKey: ['admin-sena-instructors'],
    queryFn: () => lastValueFrom(this.http.get<SenaInstructorItem[]>('/api/admin/sena/instructors')),
  }));
  readonly assignmentsQuery = injectQuery(() => ({
    queryKey: ['admin-sena'],
    queryFn: () => lastValueFrom(this.http.get<SenaAssignmentItem[]>('/api/admin/sena/assignments')),
  }));
  readonly catalogQuery = injectQuery(() => ({
    queryKey: ['admin-sena-catalog'],
    queryFn: () => lastValueFrom(this.http.get<SenaCatalog>('/api/admin/sena/catalog')),
  }));
  readonly usersQuery = injectQuery(() => ({
    queryKey: ['admin-users', 'sena-teachers'],
    queryFn: () => lastValueFrom(this.http.get<UserListItem[]>('/api/admin/users')),
    enabled: this.canManage(),
  }));

  campusOptions(): { id: string; name: string }[] {
    const catalogCampuses = this.catalogQuery.data()?.campuses ?? [];
    if (catalogCampuses.length > 0) {
      return catalogCampuses;
    }
    return this.scope.campuses().filter((campus) => !campus.isPrimary).map((campus) => ({ id: campus.id, name: campus.name }));
  }

  programOptions(): SenaProgramItem[] {
    const catalogPrograms = this.catalogQuery.data()?.programs ?? [];
    const programs = catalogPrograms.length > 0 ? catalogPrograms : (this.programsQuery.data() ?? []).filter((item) => item.isActive);
    return programs.filter((program) => this.matchesSelectedCampus(program.campusId));
  }

  gradeOptions(): { id: string; name: string; order: number }[] {
    const campusId = this.selectedProgramCampusId();
    const catalog = this.catalogQuery.data();
    const grades = catalog?.grades ?? [];
    if (!campusId) {
      return grades;
    }
    const gradeIds = new Set((catalog?.groups ?? []).filter((group) => group.campusId === campusId).map((group) => group.gradeId));
    return grades.filter((grade) => gradeIds.has(grade.id));
  }

  groupOptions(): { id: string; name: string; gradeId: string; campusId: string; gradeOrder: number }[] {
    const campusId = this.selectedProgramCampusId();
    const gradeId = this.assignmentForm.controls.gradeId.value;
    return (this.catalogQuery.data()?.groups ?? []).filter((group) => {
      const campusOk = !campusId || !group.campusId || group.campusId === campusId;
      const gradeOk = !gradeId || !group.gradeId || group.gradeId === gradeId;
      return campusOk && gradeOk;
    });
  }

  instructorOptions(): SenaInstructorItem[] {
    const catalogInstructors = this.catalogQuery.data()?.instructors ?? [];
    if (catalogInstructors.length > 0) {
      return catalogInstructors.filter((item) => item.isActive);
    }
    return (this.instructorsQuery.data() ?? []).filter((item) => item.isActive);
  }

  teacherOptions(): { id: string; displayName: string; campusId: string | null }[] {
    const campusId = this.selectedProgramCampusId();
    const catalogTeachers = this.catalogQuery.data()?.teachers ?? [];
    const teachers = catalogTeachers.length > 0
      ? catalogTeachers
      : (this.usersQuery.data() ?? [])
          .filter((user) => user.role === 'Profesor' && user.isActive)
          .map((user) => ({ id: user.id, displayName: user.displayName, campusId: user.campusId }));
    if (!campusId) {
      return teachers;
    }
    const campusTeachers = teachers.filter((teacher) => !teacher.campusId || teacher.campusId === campusId);
    return campusTeachers.length > 0 ? campusTeachers : teachers;
  }

  readonly programMutation = injectMutation(() => ({
    mutationFn: () => {
      const body = this.programForm.getRawValue();
      const id = this.editingProgramId();
      return id
        ? lastValueFrom(this.http.put(`/api/admin/sena/programs/${id}`, body))
        : lastValueFrom(this.http.post('/api/admin/sena/programs', body));
    },
    onSuccess: async () => {
      this.programOpen.set(false);
      await this.refreshSena();
      await this.alerts.success('El convenio SENA quedó guardado.');
    },
    onError: async (error: unknown) => this.showError(error, 'No fue posible guardar el convenio.'),
  }));
  readonly instructorMutation = injectMutation(() => ({
    mutationFn: () => {
      const body = this.instructorForm.getRawValue();
      const id = this.editingInstructorId();
      return id
        ? lastValueFrom(this.http.put(`/api/admin/sena/instructors/${id}`, body))
        : lastValueFrom(this.http.post('/api/admin/sena/instructors', body));
    },
    onSuccess: async () => {
      this.instructorOpen.set(false);
      await this.refreshSena();
      await this.alerts.success('El instructor SENA quedó guardado.');
    },
    onError: async (error: unknown) => this.showError(error, 'No fue posible guardar el instructor.'),
  }));
  readonly assignmentMutation = injectMutation(() => ({
    mutationFn: () => {
      const raw = this.assignmentForm.getRawValue();
      const grade = (this.catalogQuery.data()?.grades ?? []).find((item) => item.id === raw.gradeId);
      const body = {
        programId: raw.programId,
        schoolYear: raw.schoolYear,
        schoolGroupId: raw.schoolGroupId,
        gradeOrder: grade?.order ?? raw.gradeOrder,
        instructorId: raw.instructorId,
        accompanyingTeacherId: raw.accompanyingTeacherId,
        juryTeacherId: raw.juryTeacherId || null,
        notes: raw.notes,
      };
      const id = this.editingAssignmentId();
      return id
        ? lastValueFrom(this.http.put(`/api/admin/sena/assignments/${id}`, body))
        : lastValueFrom(this.http.post('/api/admin/sena/assignments', body));
    },
    onSuccess: async () => {
      this.assignmentOpen.set(false);
      await this.refreshSena();
      await this.alerts.success('La asignación SENA quedó guardada.');
    },
    onError: async (error: unknown) => this.showError(error, 'No fue posible guardar la asignación.'),
  }));
  readonly programRows = computed<TableRow[]>(() =>
    (this.programsQuery.data() ?? [])
      .filter((item) => this.matchesSelectedCampus(item.campusId))
      .map((item) => ({
        id: item.id,
        cells: {
          campus: item.campusName,
          name: item.name,
          status: item.isActive ? 'Activo' : 'Inactivo',
        },
        statuses: {
          status: { label: item.isActive ? 'Activo' : 'Inactivo', tone: item.isActive ? 'ok' : 'off' },
        },
        actions: this.canManageCampus(item.campusId)
          ? [
              { id: 'edit', label: 'Editar convenio', icon: 'fa-solid fa-pen', tone: 'edit' as const },
              { id: 'toggle', label: item.isActive ? 'Desactivar convenio' : 'Activar convenio', icon: 'fa-solid fa-rotate', tone: 'toggle' as const },
              { id: 'delete', label: 'Eliminar convenio', icon: 'fa-solid fa-trash', tone: 'delete' as const },
            ]
          : [],
      })),
  );
  readonly instructorRows = computed<TableRow[]>(() =>
    (this.instructorsQuery.data() ?? []).map((item) => ({
      id: item.id,
      cells: {
        name: item.fullName,
        document: item.documentNumber,
        status: item.isActive ? 'Activo' : 'Inactivo',
      },
      statuses: {
        status: { label: item.isActive ? 'Activo' : 'Inactivo', tone: item.isActive ? 'ok' : 'off' },
      },
      actions: this.canManage()
        ? [
            { id: 'edit', label: 'Editar instructor', icon: 'fa-solid fa-pen', tone: 'edit' as const },
            { id: 'toggle', label: item.isActive ? 'Desactivar instructor' : 'Activar instructor', icon: 'fa-solid fa-rotate', tone: 'toggle' as const },
          ]
        : [],
    })),
  );
  readonly assignmentRows = computed<TableRow[]>(() =>
    (this.assignmentsQuery.data() ?? [])
      .filter((item) => this.matchesSelectedCampus(item.campusId))
      .map((item) => ({
        id: item.id,
        cells: {
          program: item.programName,
          campus: item.campusName,
          year: String(item.schoolYear),
          group: item.groupName,
          grade: String(item.gradeOrder),
          instructor: item.instructorName,
          teacher: item.accompanyingTeacherName,
          jury: item.juryTeacherName || '—',
          notes: item.notes,
        },
        actions: this.canManageCampus(item.campusId)
          ? [
              { id: 'edit', label: 'Editar asignación', icon: 'fa-solid fa-pen', tone: 'edit' as const },
              { id: 'delete', label: 'Eliminar asignación', icon: 'fa-solid fa-trash', tone: 'delete' as const },
            ]
          : [],
      })),
  );

  canManage(): boolean {
    const user = this.auth.currentUser();
    if (!user) {
      return false;
    }
    if (user.role === 'Rector') {
      return true;
    }
    if (user.role !== 'Coordinador' || !user.campusId) {
      return false;
    }
    const campus = this.scope.campuses().find((item) => item.id === user.campusId);
    return campus ? !campus.isPrimary : true;
  }

  canManageCampus(campusId: string): boolean {
    const user = this.auth.currentUser();
    if (!user || !this.canManage()) {
      return false;
    }
    if (user.role === 'Rector') {
      return true;
    }
    return user.campusId === campusId;
  }

  startProgram(): void {
    this.editingProgramId.set(null);
    const campuses = this.campusOptions();
    const selected = this.scope.selectedCampusId();
    const campusId = selected !== 'all' && selected !== 'general' && campuses.some((campus) => campus.id === selected)
      ? selected
      : (this.auth.currentUser()?.campusId && campuses.some((campus) => campus.id === this.auth.currentUser()?.campusId)
        ? this.auth.currentUser()!.campusId!
        : '');
    this.programForm.reset({ campusId, name: '' });
    this.programOpen.set(true);
  }

  startInstructor(): void {
    this.editingInstructorId.set(null);
    this.instructorForm.reset({ fullName: '', documentNumber: '' });
    this.instructorOpen.set(true);
  }

  startAssignment(): void {
    this.editingAssignmentId.set(null);
    this.assignmentForm.reset({
      programId: '',
      schoolYear: 2026,
      gradeId: '',
      schoolGroupId: '',
      gradeOrder: 10,
      instructorId: '',
      accompanyingTeacherId: '',
      juryTeacherId: '',
      notes: '',
    });
    this.assignmentOpen.set(true);
  }

  onProgramChange(): void {
    this.assignmentForm.controls.gradeId.setValue('');
    this.assignmentForm.controls.schoolGroupId.setValue('');
  }

  onGradeChange(): void {
    this.assignmentForm.controls.schoolGroupId.setValue('');
    const grade = (this.catalogQuery.data()?.grades ?? []).find((item) => item.id === this.assignmentForm.controls.gradeId.value);
    if (grade) {
      this.assignmentForm.controls.gradeOrder.setValue(grade.order);
    }
  }

  saveProgram(): void {
    this.programMutation.mutate();
  }

  saveInstructor(): void {
    this.instructorMutation.mutate();
  }

  saveAssignment(): void {
    this.assignmentMutation.mutate();
  }

  async onProgramAction(event: TableActionEvent): Promise<void> {
    const program = (this.programsQuery.data() ?? []).find((item) => item.id === event.rowId);
    if (!program) {
      return;
    }
    if (event.actionId === 'edit') {
      this.editingProgramId.set(program.id);
      this.programForm.setValue({ campusId: program.campusId, name: program.name });
      this.programOpen.set(true);
      return;
    }
    if (event.actionId === 'toggle') {
      await lastValueFrom(this.http.post(`/api/admin/sena/programs/${program.id}/toggle`, {}));
      await this.refreshSena();
      await this.alerts.success('El estado del convenio quedó actualizado.');
      return;
    }
    if (event.actionId === 'delete') {
      const confirmed = await this.alerts.confirmDelete('El convenio SENA se eliminará.');
      if (confirmed) {
        await lastValueFrom(this.http.delete(`/api/admin/sena/programs/${program.id}`));
        await this.refreshSena();
        await this.alerts.success('El convenio SENA quedó eliminado.');
      }
    }
  }

  async onInstructorAction(event: TableActionEvent): Promise<void> {
    const instructor = (this.instructorsQuery.data() ?? []).find((item) => item.id === event.rowId);
    if (!instructor) {
      return;
    }
    if (event.actionId === 'edit') {
      this.editingInstructorId.set(instructor.id);
      this.instructorForm.setValue({ fullName: instructor.fullName, documentNumber: instructor.documentNumber });
      this.instructorOpen.set(true);
      return;
    }
    if (event.actionId === 'toggle') {
      await lastValueFrom(this.http.post(`/api/admin/sena/instructors/${instructor.id}/toggle`, {}));
      await this.refreshSena();
      await this.alerts.success('El estado del instructor quedó actualizado.');
    }
  }

  async onAssignmentAction(event: TableActionEvent): Promise<void> {
    const assignment = (this.assignmentsQuery.data() ?? []).find((item) => item.id === event.rowId);
    if (!assignment) {
      return;
    }
    if (event.actionId === 'edit') {
      const group = (this.catalogQuery.data()?.groups ?? []).find((item) => item.id === assignment.schoolGroupId);
      this.editingAssignmentId.set(assignment.id);
      this.assignmentForm.setValue({
        programId: assignment.programId,
        schoolYear: assignment.schoolYear,
        gradeId: group?.gradeId ?? '',
        schoolGroupId: assignment.schoolGroupId,
        gradeOrder: assignment.gradeOrder,
        instructorId: assignment.instructorId,
        accompanyingTeacherId: assignment.accompanyingTeacherId,
        juryTeacherId: assignment.juryTeacherId ?? '',
        notes: assignment.notes,
      });
      this.assignmentOpen.set(true);
      return;
    }
    if (event.actionId === 'delete') {
      const confirmed = await this.alerts.confirmDelete('La asignación SENA se eliminará.');
      if (confirmed) {
        await lastValueFrom(this.http.delete(`/api/admin/sena/assignments/${assignment.id}`));
        await this.refreshSena();
        await this.alerts.success('La asignación SENA quedó eliminada.');
      }
    }
  }

  private selectedProgramCampusId(): string {
    const programId = this.assignmentForm.controls.programId.value;
    const program = this.programOptions().find((item) => item.id === programId)
      ?? (this.programsQuery.data() ?? []).find((item) => item.id === programId);
    return program?.campusId ?? '';
  }

  private matchesSelectedCampus(campusId: string): boolean {
    const selected = this.scope.selectedCampusId();
    if (!this.scope.canSeeAll() || selected === 'all' || selected === 'general') {
      return true;
    }
    return campusId === selected;
  }

  private async refreshSena(): Promise<void> {
    await this.queryClient.invalidateQueries({ queryKey: ['admin-sena'] });
    await this.queryClient.invalidateQueries({ queryKey: ['admin-sena-instructors'] });
    await this.queryClient.invalidateQueries({ queryKey: ['admin-sena-programs'] });
    await this.queryClient.invalidateQueries({ queryKey: ['admin-sena-catalog'] });
  }

  private async showError(error: unknown, fallback: string): Promise<void> {
    const message = (error as { error?: { message?: string } })?.error?.message;
    await this.alerts.error(message || fallback);
  }
}
