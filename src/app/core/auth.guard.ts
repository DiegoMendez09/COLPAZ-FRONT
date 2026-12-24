import { inject } from '@angular/core';
import { CanActivateFn, Router } from '@angular/router';
import { AuthService } from './auth.service';

export const authGuard: CanActivateFn = async () => {
  const auth = inject(AuthService);
  const router = inject(Router);

  if (!auth.loaded()) {
    await auth.restoreSession();
  }

  return auth.isAuthenticated() ? true : router.parseUrl('/login');
};

export const roleGuard = (roles: string[]): CanActivateFn => {
  return async () => {
    const auth = inject(AuthService);
    const router = inject(Router);

    if (!auth.loaded()) {
      await auth.restoreSession();
    }

    if (!auth.isAuthenticated()) {
      return router.parseUrl('/login');
    }

    return auth.hasAnyRole(roles) ? true : router.parseUrl('/admin/denied');
  };
};
