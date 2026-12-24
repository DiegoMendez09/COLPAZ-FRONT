import { Component, computed, inject } from '@angular/core';
import { HttpClient } from '@angular/common/http';
import { Router, RouterLink } from '@angular/router';
import { injectQuery } from '@tanstack/angular-query';
import { lastValueFrom } from 'rxjs';
import { AcademicStructure, CourseListItem } from '../core/models';
import { CampusScopeStore } from '../core/campus-scope.store';
import { DataTable, TableActionEvent, TableColumn, TableRow } from '../shared/data-table';

@Component({
  selector: 'app-academic-page',
  imports: [RouterLink, DataTable],
  template: `
    <header [class]="isCampusView() ? 'moodle-hero' : 'admin-page-head'">
      <h1>{{ isCampusView() ? 'Mis cursos' : 'Área académica' }}</h1>
      <p>{{ isCampusView() ? 'Entre a cada curso para ver materiales, anuncios y actividades.' : 'Cursos, grupos y matrículas de la sede seleccionada.' }}</p>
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
        <h2>Grupos por grado</h2>
        <p>Niveles: {{ levelNames(data) }}</p>
        <app-data-table caption="Grupos por grado" [columns]="groupColumns" [rows]="groupRows()" emptyText="No hay grupos." />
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
  `,
})
export class AcademicPage {
  private readonly http = inject(HttpClient);
  private readonly router = inject(Router);
  private readonly scope = inject(CampusScopeStore);
  readonly groupColumns: TableColumn[] = [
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
  readonly structureQuery = injectQuery(() => ({
    queryKey: ['admin-structure', this.scope.selectedCampusId()],
    queryFn: () => lastValueFrom(this.http.get<AcademicStructure>(`/api/admin/academic/structure${this.scope.campusQuery()}`)),
  }));
  readonly coursesQuery = injectQuery(() => ({
    queryKey: ['admin-courses', this.scope.selectedCampusId()],
    queryFn: () => lastValueFrom(this.http.get<CourseListItem[]>(`/api/admin/academic/courses${this.scope.campusQuery()}`)),
  }));
  readonly groupRows = computed<TableRow[]>(() => {
    const data = this.structureQuery.data();
    if (!data) {
      return [];
    }
    return data.groups.map((group) => ({
      id: group.id,
      cells: {
        grade: data.grades.find((grade) => grade.id === group.gradeId)?.name ?? 'Grado',
        group: group.name,
      },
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
}
