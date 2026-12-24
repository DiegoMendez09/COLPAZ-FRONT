import { Component, inject } from '@angular/core';
import { ActivatedRoute, RouterLink } from '@angular/router';
import { HttpClient } from '@angular/common/http';
import { injectQuery } from '@tanstack/angular-query';
import { lastValueFrom } from 'rxjs';
import { CampusItem, InstitutionalPage, InstitutionProfile } from '../core/models';
import { DataTable, TableColumn, TableRow } from '../shared/data-table';

@Component({
  selector: 'app-institution-page',
  imports: [RouterLink, DataTable],
  template: `
    <div class="page-wrap">
      @if (slug === 'sedes') {
        <div class="section-title">
          <h1>Sedes</h1>
          <hr />
          <p class="lead">Catorce sedes activas y una sede en cierre temporal, con código DANE oficial.</p>
        </div>
        @if (campusesQuery.isPending()) {
          <p>Cargando sedes...</p>
        } @else if (campusesQuery.isError()) {
          <p class="alert">No fue posible cargar las sedes.</p>
        } @else {
          <app-data-table caption="Sedes de la institución" [columns]="campusColumns" [rows]="campusRows()" emptyText="No hay sedes publicadas." />
        }
      } @else if (slug === 'nosotros' && profileQuery.data(); as profile) {
        <article class="card">
          <p class="eyebrow">Institución</p>
          <h1>{{ profile.name }}</h1>
          <p>{{ profile.municipality }}, {{ profile.department }}. Código DANE {{ profile.daneCode }}. Sector {{ profile.sector }}, calendario {{ profile.calendar }}, carácter {{ profile.character }}.</p>
          <p>Rector: {{ profile.rectorName }}. Zona {{ profile.zone }}. {{ profile.activeCampusCount }} sedes activas.</p>
          <p>Oferta: {{ profile.levels }}. Modelos: {{ profile.models }}. Jornadas: {{ profile.shifts }}.</p>
          <p>Matrícula {{ profile.enrollmentYear }}: {{ profile.enrollmentCount }} estudiantes. Clasificación ICFES {{ profile.icfesClassification }}. Saber 11 {{ profile.saberYear }}: {{ profile.saberEvaluated }} evaluados, puntaje global {{ profile.saberGlobalScore }}, puesto municipal {{ profile.saberMunicipalityRank }} y departamental {{ profile.saberDepartmentRank }}.</p>
          <p class="muted">Fuentes: {{ profile.sources }}</p>
          <p><a routerLink="/institucion/sedes">Ver sedes</a> · <a routerLink="/convivencia">Convivencia escolar</a></p>
        </article>
      } @else if (slug === 'nosotros' && profileQuery.isPending()) {
        <p>Cargando página institucional...</p>
      } @else if (slug === 'nosotros' && profileQuery.isError()) {
        <p class="alert">No fue posible cargar el perfil institucional.</p>
      } @else if (pageQuery.isPending()) {
        <p>Cargando página institucional...</p>
      } @else if (pageQuery.data(); as item) {
        <article class="card">
          <p class="eyebrow">Institución</p>
          <h1>{{ item.title }}</h1>
          <p>{{ item.body }}</p>
        </article>
      } @else {
        <p class="alert">No fue posible cargar la página institucional.</p>
      }
    </div>
  `,
})
export class InstitutionPage {
  private readonly http = inject(HttpClient);
  private readonly route = inject(ActivatedRoute);
  readonly slug = this.route.snapshot.paramMap.get('slug') ?? 'nosotros';
  readonly campusColumns: TableColumn[] = [
    { key: 'name', header: 'Sede' },
    { key: 'dane', header: 'Código DANE' },
    { key: 'zone', header: 'Zona' },
    { key: 'address', header: 'Dirección' },
    { key: 'status', header: 'Estado', kind: 'status' },
  ];
  readonly profileQuery = injectQuery(() => ({
    queryKey: ['public-institution'],
    queryFn: () => lastValueFrom(this.http.get<InstitutionProfile>('/api/public/institution')),
  }));
  readonly campusesQuery = injectQuery(() => ({
    queryKey: ['public-campuses'],
    queryFn: () => lastValueFrom(this.http.get<CampusItem[]>('/api/public/campuses')),
  }));
  readonly pageQuery = injectQuery(() => ({
    queryKey: ['public-page', this.slug],
    queryFn: () => lastValueFrom(this.http.get<InstitutionalPage>(`/api/public/pages/${this.slug}`)),
  }));

  campusRows(): TableRow[] {
    return (this.campusesQuery.data() ?? []).map((campus) => ({
      id: campus.id,
      cells: {
        name: campus.name,
        dane: campus.daneCode,
        zone: campus.zone,
        address: campus.address,
        status: campus.status,
      },
      statuses: {
        status: { label: campus.status, tone: campus.status === 'Activa' ? 'ok' : 'warn' },
      },
    }));
  }
}
