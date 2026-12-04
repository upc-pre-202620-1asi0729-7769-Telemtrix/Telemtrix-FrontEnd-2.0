import { Routes } from '@angular/router';

/** Lazy routes under /incidents. Drivers and fleet managers can both list and report. */
export const INCIDENTS_ROUTES: Routes = [
  {
    path: '',
    title: 'Motus | Incidents',
    loadComponent: () =>
      import('./incident-list/incident-list.component').then((m) => m.IncidentListComponent),
  },
  {
    path: 'new',
    title: 'Motus | Incidents',
    loadComponent: () =>
      import('./incident-form/incident-form.component').then((m) => m.IncidentFormComponent),
  },
];
