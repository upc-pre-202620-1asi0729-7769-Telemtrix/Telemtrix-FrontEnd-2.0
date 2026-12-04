import { Routes } from '@angular/router';

import { roleGuard } from '../../core/guards/role.guard';
import { Role } from '../../core/models/user.model';

/** Lazy routes under /vehicles. Detail is for everyone; creating and editing are for fleet managers only. */
export const VEHICLES_ROUTES: Routes = [
  {
    path: '',
    title: 'Motus | Vehicles',
    loadComponent: () =>
      import('./vehicle-list/vehicle-list.component').then((m) => m.VehicleListComponent),
  },
  {
    path: 'new',
    title: 'Motus | Vehicles',
    canActivate: [roleGuard([Role.FLEET_MANAGER])],
    loadComponent: () =>
      import('./vehicle-form/vehicle-form.component').then((m) => m.VehicleFormComponent),
  },
  {
    path: ':id',
    title: 'Motus | Vehicles',
    loadComponent: () =>
      import('./vehicle-detail/vehicle-detail.component').then((m) => m.VehicleDetailComponent),
  },
  {
    path: ':id/edit',
    title: 'Motus | Vehicles',
    canActivate: [roleGuard([Role.FLEET_MANAGER])],
    loadComponent: () =>
      import('./vehicle-form/vehicle-form.component').then((m) => m.VehicleFormComponent),
  },
];
