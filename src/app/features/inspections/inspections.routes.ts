import { Routes } from '@angular/router';

/** Lazy routes under /inspections. Drivers and fleet managers can both list and register. */
export const INSPECTIONS_ROUTES: Routes = [
  {
    path: '',
    title: 'Motus | Inspections',
    loadComponent: () =>
      import('./inspection-list/inspection-list.component').then((m) => m.InspectionListComponent),
  },
  {
    path: 'new',
    title: 'Motus | Inspections',
    loadComponent: () =>
      import('./inspection-form/inspection-form.component').then((m) => m.InspectionFormComponent),
  },
];
