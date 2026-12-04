import { Routes } from '@angular/router';

import { roleGuard } from '../../core/guards/role.guard';
import { Role } from '../../core/models/user.model';

/** Lazy routes under /users. Fleet managers only (also enforced by the backend for listing). */
export const USERS_ROUTES: Routes = [
  {
    path: '',
    title: 'Motus | Users',
    canActivate: [roleGuard([Role.FLEET_MANAGER])],
    loadComponent: () =>
      import('./user-list/user-list.component').then((m) => m.UserListComponent),
  },
  {
    path: 'new',
    title: 'Motus | Users',
    canActivate: [roleGuard([Role.FLEET_MANAGER])],
    loadComponent: () =>
      import('./user-form/user-form.component').then((m) => m.UserFormComponent),
  },
];
