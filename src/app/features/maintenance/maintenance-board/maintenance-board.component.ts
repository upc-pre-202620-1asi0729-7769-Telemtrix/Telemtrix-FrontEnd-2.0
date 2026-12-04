import { DatePipe, DecimalPipe } from '@angular/common';
import { ChangeDetectionStrategy, Component, OnInit, computed, inject, signal } from '@angular/core';
import { MatButtonModule } from '@angular/material/button';
import { MatCardModule } from '@angular/material/card';
import { MatIconModule } from '@angular/material/icon';
import { MatProgressSpinnerModule } from '@angular/material/progress-spinner';
import { RouterLink } from '@angular/router';
import { TranslatePipe } from '@ngx-translate/core';
import { forkJoin } from 'rxjs';

import { Incident, IncidentStatus } from '../../../core/models/incident.model';
import { MaintenanceOrder, MaintenanceStatus } from '../../../core/models/maintenance-order.model';
import { Role } from '../../../core/models/user.model';
import { Vehicle } from '../../../core/models/vehicle.model';
import { AuthService } from '../../../core/services/auth.service';
import { MaintenanceService } from '../../../core/services/maintenance.service';
import { IncidentService } from '../../../core/services/incident.service';
import { NotificationService } from '../../../core/services/notification.service';
import { VehicleService } from '../../../core/services/vehicle.service';
import { LoadingSpinnerComponent } from '../../../shared/components/loading-spinner/loading-spinner.component';
import { StatusChipComponent } from '../../../shared/components/status-chip/status-chip.component';

interface BoardColumn {
  status: MaintenanceStatus;
  icon: string;
}

/** Next status in the flow. COMPLETED is final. */
const NEXT_STATUS: Readonly<Partial<Record<MaintenanceStatus, MaintenanceStatus>>> = {
  [MaintenanceStatus.PENDING]: MaintenanceStatus.IN_PROGRESS,
  [MaintenanceStatus.IN_PROGRESS]: MaintenanceStatus.COMPLETED,
};

@Component({
  selector: 'app-maintenance-board',
  imports: [
    RouterLink,
    DatePipe,
    DecimalPipe,
    MatCardModule,
    MatButtonModule,
    MatIconModule,
    MatProgressSpinnerModule,
    TranslatePipe,
    StatusChipComponent,
    LoadingSpinnerComponent,
  ],
  templateUrl: './maintenance-board.component.html',
  styleUrl: './maintenance-board.component.css',
  changeDetection: ChangeDetectionStrategy.OnPush,
})
export class MaintenanceBoardComponent implements OnInit {
  private readonly maintenanceService = inject(MaintenanceService);
  private readonly vehicleService = inject(VehicleService);
  private readonly incidentService = inject(IncidentService);
  private readonly authService = inject(AuthService);
  private readonly notifications = inject(NotificationService);

  protected readonly orders = signal<MaintenanceOrder[]>([]);
  protected readonly vehicles = signal<Vehicle[]>([]);
  private readonly incidents = signal<Incident[]>([]);
  protected readonly loading = signal(false);
  protected readonly MaintenanceStatus = MaintenanceStatus;
  /** Id of the order whose status is being changed (disables its button). */
  protected readonly updatingId = signal<number | null>(null);

  protected readonly canManage = computed(() => this.authService.hasRole(Role.FLEET_MANAGER));

  protected readonly columns: readonly BoardColumn[] = [
    { status: MaintenanceStatus.PENDING, icon: 'pending_actions' },
    { status: MaintenanceStatus.IN_PROGRESS, icon: 'engineering' },
    { status: MaintenanceStatus.COMPLETED, icon: 'task_alt' },
  ];

  /** Orders grouped by status. */
  protected readonly grouped = computed(() => {
    const groups: Record<MaintenanceStatus, MaintenanceOrder[]> = {
      [MaintenanceStatus.PENDING]: [],
      [MaintenanceStatus.IN_PROGRESS]: [],
      [MaintenanceStatus.COMPLETED]: [],
    };
    for (const order of this.orders()) {
      groups[order.status].push(order);
    }
    return groups;
  });

  private readonly plates = computed(
    () => new Map(this.vehicles().map((vehicle) => [vehicle.id, vehicle.plate])),
  );

  /** order id -> incidents the fleet manager linked to it. */
  private readonly linkedIncidents = computed(() => {
    const result = new Map<number, Incident[]>();
    for (const incident of this.incidents()) {
      if (incident.maintenanceOrderId !== null) {
        result.set(incident.maintenanceOrderId, [...(result.get(incident.maintenanceOrderId) ?? []), incident]);
      }
    }
    return result;
  });

  ngOnInit(): void {
    this.load();
  }

  protected plateOf(vehicleId: number): string {
    return this.plates().get(vehicleId) ?? `#${vehicleId}`;
  }

  /** Incidents linked to this order that are still not resolved (the fleet manager closes them). */
  protected pendingIncidents(order: MaintenanceOrder): number {
    return (this.linkedIncidents().get(order.id) ?? []).filter((i) => i.status !== IncidentStatus.RESOLVED).length;
  }

  protected nextStatus(order: MaintenanceOrder): MaintenanceStatus | null {
    return NEXT_STATUS[order.status] ?? null;
  }

  protected advance(order: MaintenanceOrder): void {
    const next = this.nextStatus(order);
    if (next === null || this.updatingId() !== null) {
      return;
    }
    this.updatingId.set(order.id);
    this.maintenanceService.updateStatus(order.id, next).subscribe({
      next: (updated) => {
        this.orders.update((list) => list.map((o) => (o.id === updated.id ? updated : o)));
        this.updatingId.set(null);
        this.notifications.success('maintenance.statusChanged');
      },
      error: (error: unknown) => {
        this.updatingId.set(null);
        this.notifications.error(error, 'maintenance.statusError');
      },
    });
  }

  private load(): void {
    this.loading.set(true);
    forkJoin({
      orders: this.maintenanceService.getAll(),
      vehicles: this.vehicleService.getAll(),
      incidents: this.incidentService.getAll(),
    }).subscribe({
      next: ({ orders, vehicles, incidents }) => {
        this.orders.set(orders);
        this.vehicles.set(vehicles);
        this.incidents.set(incidents);
        this.loading.set(false);
      },
      error: (error: unknown) => {
        this.loading.set(false);
        this.notifications.error(error, 'maintenance.loadError');
      },
    });
  }
}
