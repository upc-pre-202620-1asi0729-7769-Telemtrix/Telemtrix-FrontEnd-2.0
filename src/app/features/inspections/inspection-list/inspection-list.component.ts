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

import { Inspection } from '../../../core/models/inspection.model';
import { Role } from '../../../core/models/user.model';
import { Vehicle } from '../../../core/models/vehicle.model';
import { AuthService } from '../../../core/services/auth.service';
import { maintenanceParamsForInspection } from '../../../core/services/fleet-insights.service';
import { InspectionService } from '../../../core/services/inspection.service';
import { NotificationService } from '../../../core/services/notification.service';
import { VehicleService } from '../../../core/services/vehicle.service';
import { EmptyStateComponent } from '../../../shared/components/empty-state/empty-state.component';
import { LoadingSpinnerComponent } from '../../../shared/components/loading-spinner/loading-spinner.component';
import {
  SegmentOption,
  SegmentedFilterComponent,
} from '../../../shared/components/segmented-filter/segmented-filter.component';
import { StatusChipComponent } from '../../../shared/components/status-chip/status-chip.component';

type Filter = 'all' | 'failed';

/** Inspection records. They are information: nothing here is resolved or closed automatically. */
@Component({
  selector: 'app-inspection-list',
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
  templateUrl: './inspection-list.component.html',
  styleUrl: './inspection-list.component.css',
  changeDetection: ChangeDetectionStrategy.OnPush,
})
export class InspectionListComponent implements OnInit {
  private readonly inspectionService = inject(InspectionService);
  private readonly vehicleService = inject(VehicleService);
  private readonly authService = inject(AuthService);
  private readonly notifications = inject(NotificationService);
  private readonly translate = inject(TranslateService);
  private readonly router = inject(Router);

  protected readonly inspections = signal<Inspection[]>([]);
  protected readonly vehicles = signal<Vehicle[]>([]);
  protected readonly loading = signal(false);
  protected readonly filter = signal<string>('all');

  protected readonly canManage = computed(() => this.authService.hasRole(Role.FLEET_MANAGER));

  protected readonly displayedColumns = [
    'vehicle',
    'inspector',
    'date',
    'result',
    'observations',
    'actions',
  ];

  /** vehicleId -> plate. */
  private readonly plates = computed(
    () => new Map(this.vehicles().map((vehicle) => [vehicle.id, vehicle.plate])),
  );

  /** Stable query params that pre-fill "Give maintenance" with the failed items. */
  protected readonly maintenanceParams = computed(
    () =>
      new Map(
        this.inspections().map((inspection) => [
          inspection.id,
          maintenanceParamsForInspection(inspection, this.translate),
        ]),
      ),
  );

  protected readonly options = computed<SegmentOption[]>(() => [
    { value: 'all', labelKey: 'links.filterAll', count: this.inspections().length },
    {
      value: 'failed',
      labelKey: 'inspections.filterFailed',
      count: this.inspections().filter((inspection) => inspection.hasFailures).length,
    },
  ]);

  protected readonly visible = computed(() =>
    (this.filter() as Filter) === 'failed'
      ? this.inspections().filter((inspection) => inspection.hasFailures)
      : this.inspections(),
  );

  ngOnInit(): void {
    this.load();
  }

  protected plateOf(vehicleId: number): string {
    return this.plates().get(vehicleId) ?? `#${vehicleId}`;
  }

  /** Overall result: FAIL when any item failed. */
  protected resultOf(inspection: Inspection): 'OK' | 'FAIL' {
    return inspection.hasFailures ? 'FAIL' : 'OK';
  }

  protected goToNew(): void {
    void this.router.navigate(['/inspections', 'new']);
  }

  private load(): void {
    this.loading.set(true);
    forkJoin({
      inspections: this.inspectionService.getAll(),
      vehicles: this.vehicleService.getAll(),
    }).subscribe({
      next: ({ inspections, vehicles }) => {
        this.inspections.set(inspections);
        this.vehicles.set(vehicles);
        this.loading.set(false);
      },
      error: (error: unknown) => {
        this.loading.set(false);
        this.notifications.error(error, 'inspections.loadError');
      },
    });
  }
}
