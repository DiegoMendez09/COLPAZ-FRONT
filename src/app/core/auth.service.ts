import { Injectable, computed, inject, signal } from '@angular/core';
import { HttpClient } from '@angular/common/http';
import { Router } from '@angular/router';
import { firstValueFrom } from 'rxjs';
import { CurrentUser, ROLE_HOME } from './models';

@Injectable({ providedIn: 'root' })
export class AuthService {
  private readonly http = inject(HttpClient);
  private readonly router = inject(Router);
  private readonly currentUserSignal = signal<CurrentUser | null>(null);
  private readonly loadedSignal = signal(false);

  readonly currentUser = this.currentUserSignal.asReadonly();
  readonly isAuthenticated = computed(() => this.currentUserSignal() !== null);
  readonly loaded = this.loadedSignal.asReadonly();

  async restoreSession(): Promise<void> {
    try {
      const user = await firstValueFrom(this.http.get<CurrentUser>('/api/auth/me'));
      this.currentUserSignal.set(user);
    } catch {
      this.currentUserSignal.set(null);
    } finally {
      this.loadedSignal.set(true);
    }
  }

  async login(username: string, password: string): Promise<CurrentUser> {
    const user = await firstValueFrom(
      this.http.post<CurrentUser>('/api/auth/login', { username, password }),
    );
    this.currentUserSignal.set(user);
    this.loadedSignal.set(true);
    return user;
  }

  async logout(): Promise<void> {
    try {
      await firstValueFrom(this.http.post('/api/auth/logout', {}));
    } finally {
      this.currentUserSignal.set(null);
      await this.router.navigateByUrl('/login');
    }
  }

  homeForRole(role: string): string {
    return ROLE_HOME[role] ?? '/admin';
  }

  hasAnyRole(roles: string[]): boolean {
    const user = this.currentUserSignal();
    return user !== null && roles.includes(user.role);
  }
}
