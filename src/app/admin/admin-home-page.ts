import { Component, inject } from '@angular/core';
import { RouterLink } from '@angular/router';
import { AuthService } from '../core/auth.service';

@Component({
  selector: 'app-admin-home-page',
  imports: [RouterLink],
  template: `
    <header class="admin-page-head">
      <h1>Inicio</h1>
      <p>Bienvenido, {{ auth.currentUser()?.displayName }}. Su rol es {{ auth.currentUser()?.role }}.</p>
    </header>
    <section class="grid-3">
      <article class="card">
        <h2>Áreas autorizadas</h2>
        <p>Use el menú para entrar a las áreas de su rol.</p>
      </article>
      <article class="card">
        <h2>Sesión</h2>
        <p>La autenticación usa una cookie HttpOnly. No se guarda información en el almacenamiento local.</p>
      </article>
      <article class="card">
        <h2>Portal</h2>
        <p><a routerLink="/">Volver al sitio público</a></p>
      </article>
    </section>
  `,
})
export class AdminHomePage {
  readonly auth = inject(AuthService);
}
