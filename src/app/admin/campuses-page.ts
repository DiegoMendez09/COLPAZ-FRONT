import { Component, computed, inject, signal } from '@angular/core';
import { HttpClient } from '@angular/common/http';
import { FormControl, FormGroup, ReactiveFormsModule, Validators } from '@angular/forms';
import { injectMutation, injectQuery, QueryClient } from '@tanstack/angular-query';
import { lastValueFrom } from 'rxjs';
import { AuthService } from '../core/auth.service';
import { AlertService } from '../core/alert.service';
import { AcademicStructure, CampusItem } from '../core/models';
import { AppModal } from '../shared/app-modal';
import { DataTable, TableActionEvent, TableColumn, TableRow } from '../shared/data-table';

@Component({
  selector: 'app-campuses-page',
  imports: [ReactiveFormsModule, DataTable, AppModal],
  template: `
    <header class="admin-page-head">
      <h1>Sedes</h1>
      <p>Cree sedes, edítelas, desactívelas o márquelas en cierre temporal.</p>
    </header>
    <section class="admin-board">
      <div class="admin-toolbar">
        @if (auth.hasAnyRole(['Rector'])) {
          <button type="button" class="btn-add" (click)="startCreate()">
            <i class="fa-solid fa-plus" aria-hidden="true"></i>
            Agregar
          </button>
        }
        <p class="muted">Las sedes oficiales quedan disponibles para consulta y pruebas por campus.</p>
      </div>
      <app-data-table
        caption="Sedes institucionales"
        [columns]="columns"
        [rows]="rows()"
        emptyText="No hay sedes cargadas."
        (actionClick)="onAction($event)"
      />
    </section>
    <app-modal [open]="formOpen()" [title]="editingId() ? 'Editar sede' : 'Nueva sede'" (closed)="closeForm()">
      <form class="form-grid" [formGroup]="form" (ngSubmit)="save()">
        <label>Nombre <input formControlName="name" /></label>
        <label>Código DANE <input formControlName="daneCode" /></label>
        <label>Zona
          <select formControlName="zone">
            <option value="Urbana">Urbana</option>
            <option value="Rural">Rural</option>
          </select>
        </label>
        <label>Dirección <input formControlName="address" /></label>
        <label>Teléfono <input formControlName="phone" /></label>
        <label>Niveles <input formControlName="levels" /></label>
        <label>Modelos <input formControlName="models" /></label>
        <fieldset class="campus-flags">
          <legend>Grados de la sede</legend>
          @for (grade of structureQuery.data()?.grades ?? []; track grade.id) {
            <label class="check-line">
              <input type="checkbox" [checked]="isGradeSelected(grade.name, grade.order)" (change)="toggleGrade(grade.name)" />
              <span>{{ grade.name }}</span>
            </label>
          }
        </fieldset>
        <label>Estado
          <select formControlName="status">
            <option value="Activa">Activa</option>
            <option value="Cierre temporal">Cierre temporal</option>
            <option value="Inactiva">Inactiva</option>
          </select>
        </label>
        <label>Tipo
          <select formControlName="kind" (change)="applyKindDefaults()">
            <option value="Principal" [disabled]="mainCampusTaken()">Sede principal</option>
            <option value="Primaria">Sede primaria</option>
            <option value="Dependiente">Sede dependiente</option>
          </select>
        </label>
        @if (mainCampusTaken()) {
          <p class="alert">Ya existe una sede principal. No puede haber más de una sede principal.</p>
        }
        <fieldset class="campus-flags">
          <legend>Organización de la sede</legend>
          <label class="check-line"><input type="checkbox" formControlName="isMain" [attr.disabled]="mainCampusTaken() ? true : null" /> <span>Sede principal</span></label>
          <label class="check-line"><input type="checkbox" formControlName="isPrimary" /> <span>Sede primaria, rural o urbana</span></label>
          <label class="check-line"><input type="checkbox" formControlName="canHaveCoordinator" /> <span>Puede tener coordinador</span></label>
          <label class="check-line"><input type="checkbox" formControlName="canHaveRector" /> <span>Puede tener rector, dependiente de la principal</span></label>
        </fieldset>
        <div class="toolbar-actions">
          <button type="submit" [disabled]="form.invalid">{{ editingId() ? 'Guardar cambios' : 'Crear sede' }}</button>
          <button type="button" class="btn-secondary" (click)="closeForm()">Cancelar</button>
        </div>
      </form>
    </app-modal>
  `,
})
export class CampusesPage {
  private readonly http = inject(HttpClient);
  private readonly queryClient = inject(QueryClient);
  private readonly alerts = inject(AlertService);
  readonly auth = inject(AuthService);
  readonly editingId = signal<string | null>(null);
  readonly formOpen = signal(false);
  readonly selectedGrades = signal<string[]>([]);
  readonly columns: TableColumn[] = [
    { key: 'name', header: 'Sede' },
    { key: 'dane', header: 'Código DANE' },
    { key: 'zone', header: 'Zona' },
    { key: 'address', header: 'Dirección' },
    { key: 'kind', header: 'Tipo' },
    { key: 'leadership', header: 'Coordinación' },
    { key: 'status', header: 'Estado', kind: 'status' },
  ];
  readonly form = new FormGroup({
    name: new FormControl('', { nonNullable: true, validators: [Validators.required] }),
    daneCode: new FormControl('', { nonNullable: true, validators: [Validators.required] }),
    zone: new FormControl('Rural', { nonNullable: true, validators: [Validators.required] }),
    address: new FormControl('', { nonNullable: true, validators: [Validators.required] }),
    phone: new FormControl('', { nonNullable: true }),
    levels: new FormControl('', { nonNullable: true }),
    models: new FormControl('', { nonNullable: true }),
    grades: new FormControl('', { nonNullable: true }),
    status: new FormControl('Activa', { nonNullable: true, validators: [Validators.required] }),
    isMain: new FormControl(false, { nonNullable: true }),
    kind: new FormControl('Primaria', { nonNullable: true }),
    isPrimary: new FormControl(true, { nonNullable: true }),
    canHaveCoordinator: new FormControl(false, { nonNullable: true }),
    canHaveRector: new FormControl(false, { nonNullable: true }),
  });
  readonly campusesQuery = injectQuery(() => ({
    queryKey: ['admin-campuses'],
    queryFn: () => lastValueFrom(this.http.get<CampusItem[]>('/api/admin/campuses')),
  }));
  readonly structureQuery = injectQuery(() => ({
    queryKey: ['admin-structure', 'campus-grades'],
    queryFn: () => lastValueFrom(this.http.get<AcademicStructure>('/api/admin/academic/structure')),
  }));
  readonly saveMutation = injectMutation(() => ({
    mutationFn: () => {
      const payload = { ...this.form.getRawValue(), grades: this.selectedGrades().join(', '), latitude: null, longitude: null };
      const id = this.editingId();
      return id
        ? lastValueFrom(this.http.put<CampusItem>(`/api/admin/campuses/${id}`, payload))
        : lastValueFrom(this.http.post<CampusItem>('/api/admin/campuses', payload));
    },
    onSuccess: async () => {
      const updated = this.editingId() !== null;
      this.closeForm();
      await this.queryClient.invalidateQueries({ queryKey: ['admin-campuses'] });
      await this.alerts.success(updated ? 'La sede quedó actualizada.' : 'La sede quedó creada.');
    },
    onError: async (error: unknown) => {
      const message = (error as { error?: { message?: string } })?.error?.message;
      await this.alerts.error(message || 'No fue posible guardar la sede.');
    },
  }));
  readonly statusMutation = injectMutation(() => ({
    mutationFn: (input: { id: string; status: string }) =>
      lastValueFrom(this.http.post<CampusItem>(`/api/admin/campuses/${input.id}/status`, { status: input.status })),
    onSuccess: async () => {
      await this.queryClient.invalidateQueries({ queryKey: ['admin-campuses'] });
      await this.alerts.success('El estado de la sede quedó actualizado.');
    },
    onError: async () => this.alerts.error('No fue posible cambiar el estado de la sede.'),
  }));
  readonly rows = computed<TableRow[]>(() =>
    (this.campusesQuery.data() ?? []).map((campus) => ({
      id: campus.id,
      cells: {
        name: campus.name,
        dane: campus.daneCode,
        zone: campus.zone,
        address: campus.address,
        kind: campus.kind || (campus.isMain ? 'Principal' : campus.isPrimary ? 'Primaria' : 'Dependiente'),
        leadership: campus.canHaveCoordinator || campus.canHaveRector ? 'Coordinador y rector' : 'Sin coordinador ni rector',
        status: campus.status,
      },
      statuses: {
        status: {
          label: campus.status,
          tone: campus.status === 'Activa' ? 'ok' : campus.status === 'Cierre temporal' ? 'warn' : 'off',
        },
      },
      actions: [
        { id: 'edit', label: 'Editar sede', icon: 'fa-solid fa-pen', tone: 'edit' as const },
        { id: 'activate', label: 'Activar sede', icon: 'fa-solid fa-circle-check', tone: 'ok' as const },
        { id: 'pause', label: 'Cierre temporal', icon: 'fa-solid fa-pause', tone: 'toggle' as const },
        { id: 'disable', label: 'Desactivar sede', icon: 'fa-solid fa-ban', tone: 'delete' as const },
      ],
    })),
  );

  readonly mainCampusTaken = computed(() => {
    const currentId = this.editingId();
    return (this.campusesQuery.data() ?? []).some((campus) => campus.isMain && campus.id !== currentId);
  });

  save(): void {
    if ((this.form.controls.isMain.value || this.form.controls.kind.value === 'Principal') && this.mainCampusTaken()) {
      void this.alerts.error('Ya existe una sede principal. No puede haber más de una sede principal.');
      return;
    }
    this.saveMutation.mutate();
  }

  applyKindDefaults(): void {
    const kind = this.form.controls.kind.value;
    if (kind === 'Principal') {
      if (this.mainCampusTaken()) {
        this.form.patchValue({ kind: 'Primaria' });
        this.applyKindDefaults();
        void this.alerts.error('Ya existe una sede principal. No puede haber más de una sede principal.');
        return;
      }
      this.form.patchValue({
        isMain: true,
        isPrimary: false,
        canHaveCoordinator: true,
        canHaveRector: true,
      });
      return;
    }

    if (kind === 'Primaria') {
      this.form.patchValue({
        isMain: false,
        isPrimary: true,
        canHaveCoordinator: false,
        canHaveRector: false,
      });
      return;
    }

    this.form.patchValue({
      isMain: false,
      isPrimary: false,
      canHaveCoordinator: true,
      canHaveRector: true,
    });
  }

  isGradeSelected(name: string, order: number): boolean {
    return this.selectedGrades().includes(name) || this.selectedGrades().includes(String(order));
  }

  toggleGrade(name: string): void {
    const current = this.selectedGrades().filter((item) => item !== name);
    const grade = (this.structureQuery.data()?.grades ?? []).find((item) => item.name === name);
    const withoutOrder = grade ? current.filter((item) => item !== String(grade.order)) : current;
    this.selectedGrades.set(this.isGradeSelected(name, grade?.order ?? -1) ? withoutOrder : [...withoutOrder, name]);
  }

  startCreate(): void {
    this.resetForm();
    this.formOpen.set(true);
  }

  closeForm(): void {
    this.formOpen.set(false);
    this.resetForm();
  }

  resetForm(): void {
    this.editingId.set(null);
    this.selectedGrades.set([]);
    this.form.reset({
      name: '',
      daneCode: '',
      zone: 'Rural',
      address: '',
      phone: '',
      levels: '',
      models: '',
      grades: '',
      status: 'Activa',
      isMain: false,
      kind: 'Primaria',
      isPrimary: true,
      canHaveCoordinator: false,
      canHaveRector: false,
    });
  }

  async onAction(event: TableActionEvent): Promise<void> {
    const campus = (this.campusesQuery.data() ?? []).find((item) => item.id === event.rowId);
    if (!campus) {
      return;
    }

    if (event.actionId === 'edit') {
      this.editingId.set(campus.id);
      this.selectedGrades.set(
        campus.grades
          .split(',')
          .map((item) => item.trim())
          .filter((item) => item.length > 0),
      );
      this.form.setValue({
        name: campus.name,
        daneCode: campus.daneCode,
        zone: campus.zone,
        address: campus.address,
        phone: campus.phone,
        levels: campus.levels,
        models: campus.models,
        grades: campus.grades,
        status: campus.status,
        isMain: campus.isMain,
        kind: campus.kind || (campus.isMain ? 'Principal' : 'Primaria'),
        isPrimary: campus.isPrimary,
        canHaveCoordinator: campus.canHaveCoordinator,
        canHaveRector: campus.canHaveRector,
      });
      this.formOpen.set(true);
      return;
    }

    const status = event.actionId === 'activate' ? 'Activa' : event.actionId === 'pause' ? 'Cierre temporal' : 'Inactiva';
    const confirmed = await this.alerts.confirm(
      'Cambiar estado de la sede',
      `La sede ${campus.name} quedará en estado ${status}.`,
      'Sí, cambiar estado',
    );
    if (confirmed) {
      this.statusMutation.mutate({ id: campus.id, status });
    }
  }
}
