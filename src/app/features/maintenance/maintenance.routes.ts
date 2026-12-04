import { Routes } from '@angular/router';

import { roleGuard } from '../../core/guards/role.guard';
import { Role } from '../../core/models/user.model';

/** Lazy routes under /maintenance. Everybody sees the board; only fleet managers create orders. */
export const MAINTENANCE_ROUTES: Routes = [
  {
    path: '',
    title: 'Motus | Maintenance',
    loadComponent: () =>
      import('./maintenance-board/maintenance-board.component').then(
        (m) => m.MaintenanceBoardComponent,
      ),
  },
  {
    path: 'new',
    title: 'Motus | Maintenance',
    canActivate: [roleGuard([Role.FLEET_MANAGER])],
    loadComponent: () =>
      import('./maintenance-form/maintenance-form.component').then(
        (m) => m.MaintenanceFormComponent,
      ),
  },
];
