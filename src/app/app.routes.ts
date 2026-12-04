import { Routes } from '@angular/router';

import { authGuard } from './core/guards/auth.guard';
import { roleGuard } from './core/guards/role.guard';
import { Role } from './core/models/user.model';

/**
 * Route map. Every feature is lazy loaded.
 *
 * - /login is public.
 * - Everything else lives inside the main layout shell and requires a valid session (authGuard).
 * - /users is restricted to FLEET_MANAGER here; finer role rules (for example who can create or edit
 *   vehicles) are declared with roleGuard inside each feature's own routes file.
 * - Unauthenticated users are redirected to /login (the guards add ?returnUrl=...).
 */
export const routes: Routes = [
  {
    path: 'login',
    title: 'Motus | Login',
    loadComponent: () =>
      import('./features/auth/login/login.component').then((m) => m.LoginComponent),
  },
  {
    path: '',
    canActivate: [authGuard],
    canActivateChild: [authGuard],
    loadComponent: () =>
      import('./layout/main-layout/main-layout.component').then((m) => m.MainLayoutComponent),
    children: [
      { path: '', pathMatch: 'full', redirectTo: 'dashboard' },
      {
        path: 'dashboard',
        title: 'Motus | Dashboard',
        loadComponent: () =>
          import('./features/dashboard/dashboard.component').then((m) => m.DashboardComponent),
      },
      {
        path: 'vehicles',
        loadChildren: () =>
          import('./features/vehicles/vehicles.routes').then((m) => m.VEHICLES_ROUTES),
      },
      {
        path: 'incidents',
        loadChildren: () =>
          import('./features/incidents/incidents.routes').then((m) => m.INCIDENTS_ROUTES),
      },
      {
        path: 'inspections',
        loadChildren: () =>
          import('./features/inspections/inspections.routes').then((m) => m.INSPECTIONS_ROUTES),
      },
      {
        path: 'maintenance',
        loadChildren: () =>
          import('./features/maintenance/maintenance.routes').then((m) => m.MAINTENANCE_ROUTES),
      },
      {
        path: 'telemetry',
        loadChildren: () =>
          import('./features/telemetry/telemetry.routes').then((m) => m.TELEMETRY_ROUTES),
      },
      {
        path: 'users',
        canActivate: [roleGuard([Role.FLEET_MANAGER])],
        loadChildren: () => import('./features/users/users.routes').then((m) => m.USERS_ROUTES),
      },
    ],
  },
  { path: '**', redirectTo: 'dashboard' },
];
