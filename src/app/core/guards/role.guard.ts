import { inject } from '@angular/core';
import { CanActivateFn, Router } from '@angular/router';

import { Role } from '../models/user.model';
import { AuthService } from '../services/auth.service';

/**
 * Guard factory: allows the route only when the signed-in user has one of the given roles.
 * Unauthenticated users go to /login; authenticated users without the role go to /dashboard.
 *
 * Usage: canActivate: [roleGuard([Role.FLEET_MANAGER])]
 */
export const roleGuard = (roles: readonly Role[]): CanActivateFn => {
  return (_route, state) => {
    const authService = inject(AuthService);
    const router = inject(Router);

    if (!authService.isAuthenticated()) {
      return router.createUrlTree(['/login'], { queryParams: { returnUrl: state.url } });
    }
    if (authService.hasAnyRole(roles)) {
      return true;
    }
    return router.createUrlTree(['/dashboard']);
  };
};
