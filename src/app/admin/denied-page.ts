import { Component } from '@angular/core';
import { RouterLink } from '@angular/router';

@Component({
  selector: 'app-denied-page',
  imports: [RouterLink],
  template: `
    <header class="page-head">
      <p class="eyebrow">Permisos</p>
      <h1>Acceso denegado</h1>
      <p class="lead">Su rol no tiene permiso para esta área.</p>
    </header>
    <p><a class="button-link" routerLink="/admin">Volver al panel</a></p>
  `,
})
export class DeniedPage {}
