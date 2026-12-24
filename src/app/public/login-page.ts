import { Component, OnInit, inject, signal } from '@angular/core';
import { FormControl, FormGroup, ReactiveFormsModule, Validators } from '@angular/forms';
import { Router, RouterLink } from '@angular/router';
import { AuthService } from '../core/auth.service';
import { A11yMenu } from '../shared/a11y-menu';
import { UiStore } from '../core/ui.store';
import { MenuDismiss } from '../core/menu-dismiss';

@Component({
  selector: 'app-login-page',
  imports: [ReactiveFormsModule, RouterLink, A11yMenu],
  template: `
    <a class="skip-link" href="#contenido">Saltar al contenido</a>
    <main id="contenido" class="login-page" tabindex="-1">
      <section class="login-card">
        <img src="logo-nsp.png" alt="Escudo institucional" />
        <p class="eyebrow">Acceso interno</p>
        <h1>Ingreso institucional</h1>
        <p class="lead">Use su usuario y contraseña. La sesión se guarda en una cookie segura.</p>
        <form class="form-grid" [formGroup]="form" (ngSubmit)="submit()">
          <label>
            Usuario
            <input formControlName="username" autocomplete="username" />
          </label>
          <label>
            Contraseña
            <input type="password" formControlName="password" autocomplete="current-password" />
          </label>
          @if (error()) {
            <p class="alert" role="alert">{{ error() }}</p>
          }
          <button type="submit" [disabled]="form.invalid || submitting()">
            <i class="fa-solid fa-right-to-bracket" aria-hidden="true"></i>
            Ingresar
          </button>
        </form>
        <p><a routerLink="/">Volver al portal</a></p>
      </section>
    </main>
    <app-a11y-menu />
  `,
})
export class LoginPage implements OnInit {
  private readonly auth = inject(AuthService);
  private readonly router = inject(Router);
  private readonly ui = inject(UiStore);
  private readonly menus = inject(MenuDismiss);
  readonly error = signal('');
  readonly submitting = signal(false);

  ngOnInit(): void {
    this.ui.applyPreferences();
    this.menus.start();
  }

  readonly form = new FormGroup({
    username: new FormControl('', { nonNullable: true, validators: [Validators.required] }),
    password: new FormControl('', { nonNullable: true, validators: [Validators.required] }),
  });

  async submit(): Promise<void> {
    if (this.form.invalid) {
      this.form.markAllAsTouched();
      return;
    }

    this.submitting.set(true);
    this.error.set('');
    try {
      const user = await this.auth.login(this.form.controls.username.value, this.form.controls.password.value);
      await this.router.navigateByUrl(this.auth.homeForRole(user.role));
    } catch {
      this.error.set('Usuario o contraseña incorrectos.');
    } finally {
      this.submitting.set(false);
    }
  }
}
