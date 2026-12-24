import { Component } from '@angular/core';
import { RouterLink } from '@angular/router';

@Component({
  selector: 'app-academic-hub-page',
  imports: [RouterLink],
  template: `
    <header class="admin-page-head">
      <h1>Área académica</h1>
      <p>Elija el módulo que desea administrar.</p>
    </header>
    <section class="grid-3">
      <article class="card">
        <h2>Niveles</h2>
        <p>Preescolar, primaria y bachillerato.</p>
        <a routerLink="/admin/academic/levels" class="btn">Abrir</a>
      </article>
      <article class="card">
        <h2>Grados</h2>
        <p>Grados dinámicos de cada nivel.</p>
        <a routerLink="/admin/academic/grades" class="btn">Abrir</a>
      </article>
      <article class="card">
        <h2>Grupos</h2>
        <p>Grupos por sede y grado.</p>
        <a routerLink="/admin/academic/groups" class="btn">Abrir</a>
      </article>
      <article class="card">
        <h2>Asignaturas</h2>
        <p>Materias institucionales.</p>
        <a routerLink="/admin/academic/subjects" class="btn">Abrir</a>
      </article>
      <article class="card">
        <h2>Asignaciones docentes</h2>
        <p>Docente, asignatura y grupo.</p>
        <a routerLink="/admin/academic/assignments" class="btn">Abrir</a>
      </article>
      <article class="card">
        <h2>Matrículas</h2>
        <p>Estudiantes por grupo.</p>
        <a routerLink="/admin/academic/enrollments" class="btn">Abrir</a>
      </article>
      <article class="card">
        <h2>Cursos</h2>
        <p>Cursos del campus por sede.</p>
        <a routerLink="/admin/academic/courses" class="btn">Abrir</a>
      </article>
      <article class="card">
        <h2>Horario</h2>
        <p>Bloques semanales por grupo.</p>
        <a routerLink="/admin/schedule" class="btn">Abrir</a>
      </article>
      <article class="card">
        <h2>Periodos académicos</h2>
        <p>Periodos del año lectivo para las actividades.</p>
        <a routerLink="/admin/academic/periods" class="btn">Abrir</a>
      </article>
      <article class="card">
        <h2>Calendario</h2>
        <p>Actividades publicadas por los docentes.</p>
        <a routerLink="/admin/calendar" class="btn">Abrir</a>
      </article>
    </section>
  `,
})
export class AcademicHubPage {}
