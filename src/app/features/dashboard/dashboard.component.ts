import { ChangeDetectionStrategy, Component, OnInit, computed, inject, signal } from '@angular/core';
import { MatButtonModule } from '@angular/material/button';
import { MatIconModule } from '@angular/material/icon';
import { RouterLink } from '@angular/router';
import { TranslatePipe, TranslateService } from '@ngx-translate/core';

import { MaintenanceStatus } from '../../core/models/maintenance-order.model';
import { Role } from '../../core/models/user.model';
import { VehicleStatus } from '../../core/models/vehicle.model';
import { AuthService } from '../../core/services/auth.service';
import {
  FleetInsightsService,
  VehicleInsight,
  maintenanceParamsForIncident,
} from '../../core/services/fleet-insights.service';
import { NotificationService } from '../../core/services/notification.service';
import { LoadingSpinnerComponent } from '../../shared/components/loading-spinner/loading-spinner.component';

interface DashboardStats {
  totalVehicles: number;
  available: number;
  inMaintenance: number;
  outOfService: number;
  activeIncidents: number;
  openIncidents: number;
  resolvedIncidents: number;
  pendingMaintenance: number;
}

type FleetKey = 'available' | 'inMaintenance' | 'outOfService';

interface FleetItem {
  key: FleetKey;
  label: string;
  tone: 'green' | 'orange' | 'red';
}

interface AttentionItem {
  key: 'activeIncidents' | 'pendingMaintenance';
  label: string;
  icon: string;
  route: string;
  cta: string;
}

/** A vehicle with incidents the fleet manager has not acted on yet, with ready-to-use links. */
interface AttentionVehicle {
  insight: VehicleInsight;
  incidents: number;
  maintenanceParams: Record<string, string>;
}

@Component({
  selector: 'app-dashboard',
  imports: [RouterLink, MatIconModule, MatButtonModule, TranslatePipe, LoadingSpinnerComponent],
  templateUrl: './dashboard.component.html',
  styleUrl: './dashboard.component.css',
  changeDetection: ChangeDetectionStrategy.OnPush,
})
export class DashboardComponent implements OnInit {
  private readonly insightsService = inject(FleetInsightsService);
  private readonly notifications = inject(NotificationService);
  private readonly authService = inject(AuthService);
  private readonly translate = inject(TranslateService);

  protected readonly loading = signal(false);
  protected readonly failed = signal(false);
  protected readonly stats = signal<DashboardStats | null>(null);
  protected readonly attention = signal<AttentionVehicle[]>([]);

  protected readonly canManage = computed(() => this.authService.hasRole(Role.FLEET_MANAGER));

  protected readonly firstName = computed(
    () => (this.authService.currentUser()?.name ?? '').split(/\s+/)[0],
  );

  protected readonly fleetItems: readonly FleetItem[] = [
    { key: 'available', label: 'dashboard.available', tone: 'green' },
    { key: 'inMaintenance', label: 'dashboard.inMaintenance', tone: 'orange' },
    { key: 'outOfService', label: 'dashboard.outOfService', tone: 'red' },
  ];

  protected readonly attentionItems: readonly AttentionItem[] = [
    {
      key: 'activeIncidents',
      label: 'dashboard.activeIncidents',
      icon: 'report_problem',
      route: '/incidents',
      cta: 'dashboard.viewIncidents',
    },
    {
      key: 'pendingMaintenance',
      label: 'dashboard.pendingMaintenance',
      icon: 'pending_actions',
      route: '/maintenance',
      cta: 'dashboard.viewMaintenance',
    },
  ];

  ngOnInit(): void {
    this.load();
  }

  protected load(): void {
    this.loading.set(true);
    this.failed.set(false);
    this.insightsService.load().subscribe({
      next: ({ vehicles, orders, insights, activeIncidentCount, openIncidentCount, resolvedIncidentCount }) => {
        const countBy = (status: VehicleStatus) => vehicles.filter((v) => v.status === status).length;
        this.stats.set({
          totalVehicles: vehicles.length,
          available: countBy(VehicleStatus.AVAILABLE),
          inMaintenance: countBy(VehicleStatus.IN_MAINTENANCE),
          outOfService: countBy(VehicleStatus.OUT_OF_SERVICE),
          // Active = not resolved yet. Only a fleet manager resolves incidents.
          activeIncidents: activeIncidentCount,
          openIncidents: openIncidentCount,
          resolvedIncidents: resolvedIncidentCount,
          pendingMaintenance: orders.filter((o) => o.status === MaintenanceStatus.PENDING).length,
        });
        this.attention.set(
          insights
            .filter((insight) => insight.needsAttention)
            .map((insight) => ({
              insight,
              incidents: insight.openIncidents.length,
              maintenanceParams: maintenanceParamsForIncident(insight.openIncidents[0], this.translate),
            }))
            .sort((a, b) => b.incidents - a.incidents),
        );
        this.loading.set(false);
      },
      error: (error: unknown) => {
        this.loading.set(false);
        this.failed.set(true);
        this.notifications.error(error, 'dashboard.loadError');
      },
    });
  }
}
