import { inject } from '@angular/core';
import type { CanActivateFn } from '@angular/router';
import { Router } from '@angular/router';

import type { Rol } from '../models/auth.model';

import { AuthService } from './auth.service';

export const authGuard: CanActivateFn = async () => {
  const auth = inject(AuthService);
  const router = inject(Router);
  await auth.ensureLoaded();

  if (auth.isAuthenticated()) {
    return true;
  }
  return router.createUrlTree(['/login']);
};

export function roleGuard(...allowedRoles: Rol[]): CanActivateFn {
  return async () => {
    const auth = inject(AuthService);
    const router = inject(Router);
    await auth.ensureLoaded();

    if (!auth.isAuthenticated()) {
      return router.createUrlTree(['/login']);
    }
    const rol = auth.rol();
    if (rol && allowedRoles.includes(rol)) {
      return true;
    }
    return router.createUrlTree(['/tabs/catalogo']);
  };
}
