import { DatePipe, DecimalPipe } from '@angular/common';
import {
  ChangeDetectionStrategy,
  Component,
  computed,
  effect,
  inject,
  input,
  signal,
  untracked,
} from '@angular/core';
import { MatButtonModule } from '@angular/material/button';
import { MatIconModule } from '@angular/material/icon';
import { Router, RouterLink } from '@angular/router';
import { TranslatePipe, TranslateService } from '@ngx-translate/core';
import { catchError, forkJoin, map, of } from 'rxjs';

import { Incident, IncidentStatus } from '../../../core/models/incident.model';
import { Inspection } from '../../../core/models/inspection.model';
import { MaintenanceOrder } from '../../../core/models/maintenance-order.model';
import { Telemetry } from '../../../core/models/telemetry.model';
import { Role } from '../../../core/models/user.model';
import { AuthService } from '../../../core/services/auth.service';
import {
  VehicleInsight,
  buildInsight,
  failedItemNames,
  maintenanceParamsForIncident,
} from '../../../core/services/fleet-insights.service';
import { IncidentService } from '../../../core/services/incident.service';
import { InspectionService } from '../../../core/services/inspection.service';
import { MaintenanceService } from '../../../core/services/maintenance.service';
import { NotificationService } from '../../../core/services/notification.service';
import { TelemetryService } from '../../../core/services/telemetry.service';
import { VehicleService } from '../../../core/services/vehicle.service';
import { LoadingSpinnerComponent } from '../../../shared/components/loading-spinner/loading-spinner.component';
import { StatusChipComponent } from '../../../shared/components/status-chip/status-chip.component';

interface TimelineEvent {
  key: string;
  kind: 'incident' | 'inspection' | 'maintenance';
  date: string;
  icon: string;
  incident?: Incident;
  inspection?: Inspection;
  order?: MaintenanceOrder;
  /** Incidents only: status set by the fleet manager. */
  incidentStatus?: IncidentStatus;
}

/**
 * One vehicle with everything that happened to it: incidents, inspections and maintenance orders in a single
 * timeline, the latest telemetry reading, and shortcuts that carry the vehicle (and the issue) to the next step.
 */
@Component({
  selector: 'app-vehicle-detail',
  imports: [
    RouterLink,
    DatePipe,
    DecimalPipe,
    MatButtonModule,
    MatIconModule,
    TranslatePipe,
    StatusChipComponent,
    LoadingSpinnerComponent,
  ],
  templateUrl: './vehicle-detail.component.html',
  styleUrl: './vehicle-detail.component.css',
  changeDetection: ChangeDetectionStrategy.OnPush,
})
export class VehicleDetailComponent {
  private readonly vehicleService = inject(VehicleService);
  private readonly incidentService = inject(IncidentService);
  private readonly inspectionService = inject(InspectionService);
  private readonly maintenanceService = inject(MaintenanceService);
  private readonly telemetryService = inject(TelemetryService);
  private readonly authService = inject(AuthService);
  private readonly notifications = inject(NotificationService);
  private readonly translate = inject(TranslateService);
  private readonly router = inject(Router);

  /** Route parameter (withComponentInputBinding). */
  readonly id = input.required<string>();

  protected readonly loading = signal(false);
  protected readonly IncidentStatus = IncidentStatus;
  protected readonly insight = signal<VehicleInsight | null>(null);
  protected readonly telemetry = signal<Telemetry | null>(null);

  protected readonly canManage = computed(() => this.authService.hasRole(Role.FLEET_MANAGER));

  /** Newest first. */
  protected readonly timeline = computed<TimelineEvent[]>(() => {
    const data = this.insight();
    if (!data) {
      return [];
    }
    const events: TimelineEvent[] = [
      ...data.incidents.map((incident) => ({
        key: `incident-${incident.id}`,
        kind: 'incident' as const,
        date: incident.date,
        icon: 'report_problem',
        incident,
        incidentStatus: incident.status,
      })),
      ...data.inspections.map((inspection) => ({
        key: `inspection-${inspection.id}`,
        kind: 'inspection' as const,
        date: inspection.date,
        icon: 'fact_check',
        inspection,
      })),
      ...data.orders.map((order) => ({
        key: `maintenance-${order.id}`,
        kind: 'maintenance' as const,
        date: order.scheduledDate,
        icon: 'build',
        order,
      })),
    ];
    return events.sort((a, b) => new Date(b.date).getTime() - new Date(a.date).getTime());
  });

  /** Query params (stable object) that pre-fill the maintenance form with the pending issue. */
  protected readonly maintenanceParams = computed(() => {
    const data = this.insight();
    const incident = data?.openIncidents[0];
    return data && incident
      ? maintenanceParamsForIncident(incident, this.translate)
      : { vehicleId: String(data?.vehicle.id ?? '') };
  });

  constructor() {
    effect(() => {
      const id = Number(this.id());
      untracked(() => this.load(id));
    });
  }

  protected isResolved(event: TimelineEvent): boolean {
    return event.incidentStatus === IncidentStatus.RESOLVED;
  }

  protected failedItems(inspection: Inspection): string {
    return failedItemNames(inspection);
  }

  protected resultOf(inspection: Inspection): 'OK' | 'FAIL' {
    return inspection.hasFailures ? 'FAIL' : 'OK';
  }

  private load(id: number): void {
    if (Number.isNaN(id)) {
      void this.router.navigate(['/vehicles']);
      return;
    }
    this.loading.set(true);
    this.insight.set(null);
    this.telemetry.set(null);
    forkJoin({
      vehicle: this.vehicleService.getById(id),
      incidents: this.incidentService.getByVehicle(id),
      inspections: this.inspectionService.getByVehicle(id),
      orders: this.maintenanceService
        .getAll()
        .pipe(map((orders) => orders.filter((order) => order.vehicleId === id))),
      telemetry: this.telemetryService.getLatest(id).pipe(catchError(() => of(null))),
    }).subscribe({
      next: ({ vehicle, incidents, inspections, orders, telemetry }) => {
        this.insight.set(buildInsight(vehicle, incidents, inspections, orders));
        this.telemetry.set(telemetry);
        this.loading.set(false);
      },
      error: (error: unknown) => {
        this.loading.set(false);
        this.notifications.error(error, 'detail.loadError');
        void this.router.navigate(['/vehicles']);
      },
    });
  }
}
