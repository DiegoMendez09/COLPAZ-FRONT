import { Component, computed, inject, signal } from '@angular/core';
import { HttpClient } from '@angular/common/http';
import { injectQuery } from '@tanstack/angular-query';
import { lastValueFrom } from 'rxjs';
import { UserListItem } from '../core/models';
import { CampusScopeStore } from '../core/campus-scope.store';
import { DataTable, TableColumn, TableRow } from '../shared/data-table';

@Component({
  selector: 'app-users-page',
  imports: [DataTable],
  template: `
    <header class="admin-page-head">
      <h1>Usuarios</h1>
      <p>Cuentas institucionales y roles asignados.</p>
    </header>
    <section class="admin-board">
      <div class="admin-toolbar">
        <p class="muted">Consulta de cuentas institucionales y su estado.</p>
        <label class="admin-search">
          <span class="sr-only">Buscar usuarios</span>
          <i class="fa-solid fa-magnifying-glass" aria-hidden="true"></i>
          <input [value]="query()" (input)="setQuery($event)" placeholder="Buscar" />
        </label>
      </div>
      @if (usersQuery.isPending()) {
        <p>Cargando usuarios...</p>
      } @else if (usersQuery.isError()) {
        <p class="alert">No fue posible cargar los usuarios.</p>
      } @else {
        <app-data-table caption="Listado de usuarios" [columns]="columns" [rows]="rows()" emptyText="No hay usuarios registrados." />
      }
    </section>
  `,
})
export class UsersPage {
  private readonly http = inject(HttpClient);
  private readonly scope = inject(CampusScopeStore);
  readonly query = signal('');
  readonly columns: TableColumn[] = [
    { key: 'username', header: 'Usuario' },
    { key: 'displayName', header: 'Nombre' },
    { key: 'role', header: 'Rol' },
    { key: 'level', header: 'Nivel docente' },
    { key: 'campus', header: 'Sede' },
    { key: 'active', header: 'Estado', kind: 'status' },
  ];
  readonly usersQuery = injectQuery(() => ({
    queryKey: ['admin-users', this.scope.selectedCampusId()],
    queryFn: () => lastValueFrom(this.http.get<UserListItem[]>(`/api/admin/users${this.scope.campusQuery()}`)),
  }));
  readonly rows = computed<TableRow[]>(() => {
    const value = this.query().trim().toLowerCase();
    return (this.usersQuery.data() ?? [])
      .filter((user) => !value || `${user.username} ${user.displayName} ${user.role}`.toLowerCase().includes(value))
      .map((user) => ({
        id: user.id,
        cells: {
          username: user.username,
          displayName: user.displayName,
          role: user.role,
          level: user.teachingLevel || '—',
          campus: user.campusName,
          active: user.isActive ? 'Activo' : 'Inactivo',
        },
        statuses: {
          active: { label: user.isActive ? 'Activo' : 'Inactivo', tone: user.isActive ? 'ok' : 'off' },
        },
      }));
  });

  setQuery(event: Event): void {
    this.query.set((event.target as HTMLInputElement).value);
  }
}
