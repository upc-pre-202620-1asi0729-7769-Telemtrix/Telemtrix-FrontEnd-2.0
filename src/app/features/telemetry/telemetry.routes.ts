import { Routes } from '@angular/router';

/** Lazy routes under /telemetry. */
export const TELEMETRY_ROUTES: Routes = [
  {
    path: '',
    title: 'Motus | Telemetry',
    loadComponent: () =>
      import('./telemetry-live/telemetry-live.component').then((m) => m.TelemetryLiveComponent),
  },
];
