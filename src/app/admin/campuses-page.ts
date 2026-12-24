import { Component, computed, inject } from '@angular/core';
import { HttpClient } from '@angular/common/http';
import { injectQuery } from '@tanstack/angular-query';
import { lastValueFrom } from 'rxjs';
import { CampusItem } from '../core/models';
import { DataTable, TableColumn, TableRow } from '../shared/data-table';

@Component({
  selector: 'app-campuses-page',
  imports: [DataTable],
  template: `
    <header class="admin-page-head">
      <h1>Sedes</h1>
      <p>Sedes oficiales con código DANE, zona y estado reportado por la Secretaría de Educación.</p>
    </header>
    <section class="admin-board">
      <app-data-table caption="Sedes institucionales" [columns]="columns" [rows]="rows()" emptyText="No hay sedes cargadas." />
    </section>
  `,
})
export class CampusesPage {
  private readonly http = inject(HttpClient);
  readonly columns: TableColumn[] = [
    { key: 'name', header: 'Sede' },
    { key: 'dane', header: 'Código DANE' },
    { key: 'zone', header: 'Zona' },
    { key: 'address', header: 'Dirección' },
    { key: 'levels', header: 'Niveles' },
    { key: 'status', header: 'Estado', kind: 'status' },
  ];
  readonly campusesQuery = injectQuery(() => ({
    queryKey: ['public-campuses'],
    queryFn: () => lastValueFrom(this.http.get<CampusItem[]>('/api/public/campuses')),
  }));
  readonly rows = computed<TableRow[]>(() =>
    (this.campusesQuery.data() ?? []).map((campus) => ({
      id: campus.id,
      cells: {
        name: campus.name,
        dane: campus.daneCode,
        zone: campus.zone,
        address: campus.address,
        levels: campus.levels || '—',
        status: campus.status,
      },
      statuses: {
        status: { label: campus.status, tone: campus.status === 'Activa' ? 'ok' : 'warn' },
      },
    })),
  );
}
