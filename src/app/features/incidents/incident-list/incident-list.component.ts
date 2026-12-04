import { DatePipe } from '@angular/common';
import { ChangeDetectionStrategy, Component, OnInit, computed, inject, signal } from '@angular/core';
import { MatButtonModule } from '@angular/material/button';
import { MatCardModule } from '@angular/material/card';
import { MatIconModule } from '@angular/material/icon';
import { MatTableModule } from '@angular/material/table';
import { MatTooltipModule } from '@angular/material/tooltip';
import { Router, RouterLink } from '@angular/router';
import { TranslatePipe, TranslateService } from '@ngx-translate/core';
import { forkJoin } from 'rxjs';

import { Incident, IncidentStatus } from '../../../core/models/incident.model';
import { MaintenanceOrder, MaintenanceStatus } from '../../../core/models/maintenance-order.model';
import { Role } from '../../../core/models/user.model';
import { Vehicle } from '../../../core/models/vehicle.model';
import { AuthService } from '../../../core/services/auth.service';
import { maintenanceParamsForIncident } from '../../../core/services/fleet-insights.service';
import { IncidentService } from '../../../core/services/incident.service';
import { MaintenanceService } from '../../../core/services/maintenance.service';
import { NotificationService } from '../../../core/services/notification.service';
import { VehicleService } from '../../../core/services/vehicle.service';
import { ConfirmDialogService } from '../../../shared/components/confirm-dialog/confirm-dialog.service';
import { EmptyStateComponent } from '../../../shared/components/empty-state/empty-state.component';
import { LoadingSpinnerComponent } from '../../../shared/components/loading-spinner/loading-spinner.component';
import {
  SegmentOption,
  SegmentedFilterComponent,
} from '../../../shared/components/segmented-filter/segmented-filter.component';
import { StatusChipComponent } from '../../../shared/components/status-chip/status-chip.component';

type Filter = 'active' | 'resolved' | 'all';

/**
 * Drivers report incidents and follow their status. Fleet managers solve them from here:
 * "Give maintenance" creates the order and links it, "Mark as resolved" closes the incident.
 * Nothing changes status by itself.
 */
@Component({
  selector: 'app-incident-list',
  imports: [
    RouterLink,
    DatePipe,
    MatTableModule,
    MatCardModule,
    MatButtonModule,
    MatIconModule,
    MatTooltipModule,
    TranslatePipe,
    StatusChipComponent,
    EmptyStateComponent,
    LoadingSpinnerComponent,
    SegmentedFilterComponent,
  ],
  templateUrl: './incident-list.component.html',
  styleUrl: './incident-list.component.css',
  changeDetection: ChangeDetectionStrategy.OnPush,
})
export class IncidentListComponent implements OnInit {
  private readonly incidentService = inject(IncidentService);
  private readonly vehicleService = inject(VehicleService);
  private readonly maintenanceService = inject(MaintenanceService);
  private readonly authService = inject(AuthService);
  private readonly notifications = inject(NotificationService);
  private readonly confirmDialog = inject(ConfirmDialogService);
  private readonly translate = inject(TranslateService);
  private readonly router = inject(Router);

  protected readonly incidents = signal<Incident[]>([]);
  protected readonly vehicles = signal<Vehicle[]>([]);
  protected readonly orders = signal<MaintenanceOrder[]>([]);
  protected readonly loading = signal(false);
  /** Id of the incident being resolved (disables its button). */
  protected readonly resolvingId = signal<number | null>(null);
  protected readonly IncidentStatus = IncidentStatus;
  protected readonly MaintenanceStatus = MaintenanceStatus;
  protected readonly filter = signal<string>('active');

  protected readonly canManage = computed(() => this.authService.hasRole(Role.FLEET_MANAGER));

  protected readonly displayedColumns = ['vehicle', 'description', 'severity', 'date', 'status', 'actions'];

  private readonly plates = computed(
    () => new Map(this.vehicles().map((vehicle) => [vehicle.id, vehicle.plate])),
  );

  private readonly ordersById = computed(() => new Map(this.orders().map((order) => [order.id, order])));

  protected readonly counts = computed(() => {
    const resolved = this.incidents().filter((i) => i.status === IncidentStatus.RESOLVED).length;
    return { active: this.incidents().length - resolved, resolved, all: this.incidents().length };
  });

  protected readonly options = computed<SegmentOption[]>(() => [
    { value: 'active', labelKey: 'links.filterActive', count: this.counts().active },
    { value: 'resolved', labelKey: 'links.filterResolved', count: this.counts().resolved },
    { value: 'all', labelKey: 'links.filterAll', count: this.counts().all },
  ]);

  protected readonly visible = computed(() => {
    const filter = this.filter() as Filter;
    if (filter === 'all') {
      return this.incidents();
    }
    return this.incidents().filter((incident) =>
      filter === 'resolved'
        ? incident.status === IncidentStatus.RESOLVED
        : incident.status !== IncidentStatus.RESOLVED,
    );
  });

  /** Stable query params that open "Schedule maintenance" pre-filled from each incident and linked to it. */
  protected readonly maintenanceParams = computed(
    () =>
      new Map(
        this.incidents().map((incident) => [
          incident.id,
          maintenanceParamsForIncident(incident, this.translate),
        ]),
      ),
  );

  ngOnInit(): void {
    this.load();
  }

  protected plateOf(vehicleId: number): string {
    return this.plates().get(vehicleId) ?? `#${vehicleId}`;
  }

  /** The maintenance order linked to the incident, if any. */
  protected orderOf(incident: Incident): MaintenanceOrder | null {
    return incident.maintenanceOrderId === null ? null : (this.ordersById().get(incident.maintenanceOrderId) ?? null);
  }

  protected goToNew(): void {
    void this.router.navigate(['/incidents', 'new']);
  }

  /** The fleet manager decides the incident is solved. Warns when the linked maintenance is not completed yet. */
  protected async resolve(incident: Incident): Promise<void> {
    if (this.resolvingId() !== null) {
      return;
    }
    const order = this.orderOf(incident);
    const maintenancePending = incident.status === IncidentStatus.OPEN || (order && order.status !== MaintenanceStatus.COMPLETED);
    const confirmed = await this.confirmDialog.open({
      title: this.translate.instant('incidents.resolveTitle'),
      message: this.translate.instant(
        maintenancePending ? 'incidents.resolveMessageUnfinished' : 'incidents.resolveMessage',
        { text: incident.description },
      ),
      confirmLabel: this.translate.instant('incidents.resolveConfirm'),
      cancelLabel: this.translate.instant('common.cancel'),
    });
    if (!confirmed) {
      return;
    }
    this.resolvingId.set(incident.id);
    this.incidentService.resolve(incident.id).subscribe({
      next: (updated) => {
        this.incidents.update((list) => list.map((item) => (item.id === updated.id ? updated : item)));
        this.resolvingId.set(null);
        this.notifications.success('incidents.resolved');
      },
      error: (error: unknown) => {
        this.resolvingId.set(null);
        this.notifications.error(error, 'incidents.resolveError');
      },
    });
  }

  private load(): void {
    this.loading.set(true);
    forkJoin({
      incidents: this.incidentService.getAll(),
      vehicles: this.vehicleService.getAll(),
      orders: this.maintenanceService.getAll(),
    }).subscribe({
      next: ({ incidents, vehicles, orders }) => {
        this.incidents.set(incidents);
        this.vehicles.set(vehicles);
        this.orders.set(orders);
        this.loading.set(false);
      },
      error: (error: unknown) => {
        this.loading.set(false);
        this.notifications.error(error, 'incidents.loadError');
      },
    });
  }
}
