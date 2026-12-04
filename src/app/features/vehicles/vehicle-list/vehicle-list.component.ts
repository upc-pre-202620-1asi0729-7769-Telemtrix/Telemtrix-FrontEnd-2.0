import { DecimalPipe } from '@angular/common';
import {
  ChangeDetectionStrategy,
  Component,
  OnInit,
  computed,
  inject,
  signal,
} from '@angular/core';
import { MatButtonModule } from '@angular/material/button';
import { MatCardModule } from '@angular/material/card';
import { MatIconModule } from '@angular/material/icon';
import { MatMenuModule } from '@angular/material/menu';
import { MatPaginatorModule, PageEvent } from '@angular/material/paginator';
import { MatTableModule } from '@angular/material/table';
import { MatTooltipModule } from '@angular/material/tooltip';
import { Router, RouterLink } from '@angular/router';
import { TranslatePipe, TranslateService } from '@ngx-translate/core';

import { Role } from '../../../core/models/user.model';
import { Vehicle, VehicleStatus } from '../../../core/models/vehicle.model';
import { AuthService } from '../../../core/services/auth.service';
import { NotificationService } from '../../../core/services/notification.service';
import { FleetInsightsService } from '../../../core/services/fleet-insights.service';
import { VehicleService } from '../../../core/services/vehicle.service';
import { ConfirmDialogService } from '../../../shared/components/confirm-dialog/confirm-dialog.service';
import { EmptyStateComponent } from '../../../shared/components/empty-state/empty-state.component';
import { LoadingSpinnerComponent } from '../../../shared/components/loading-spinner/loading-spinner.component';
import { StatusChipComponent } from '../../../shared/components/status-chip/status-chip.component';

@Component({
  selector: 'app-vehicle-list',
  imports: [
    RouterLink,
    DecimalPipe,
    MatTableModule,
    MatPaginatorModule,
    MatCardModule,
    MatButtonModule,
    MatIconModule,
    MatTooltipModule,
    MatMenuModule,
    TranslatePipe,
    StatusChipComponent,
    EmptyStateComponent,
    LoadingSpinnerComponent,
  ],
  templateUrl: './vehicle-list.component.html',
  styleUrl: './vehicle-list.component.css',
  changeDetection: ChangeDetectionStrategy.OnPush,
})
export class VehicleListComponent implements OnInit {
  private readonly vehicleService = inject(VehicleService);
  private readonly insights = inject(FleetInsightsService);
  private readonly authService = inject(AuthService);
  private readonly confirmDialog = inject(ConfirmDialogService);
  private readonly notifications = inject(NotificationService);
  private readonly translate = inject(TranslateService);
  private readonly router = inject(Router);

  protected readonly vehicles = signal<Vehicle[]>([]);
  protected readonly loading = signal(false);
  /** Ids of vehicles with incidents or failed inspections that have no maintenance yet. */
  protected readonly attention = signal<ReadonlySet<number>>(new Set());
  protected readonly pageIndex = signal(0);
  protected readonly pageSize = signal(10);
  protected readonly pageSizeOptions = [5, 10, 25];
  protected readonly allStatuses = Object.values(VehicleStatus);

  protected readonly canManage = computed(() => this.authService.hasRole(Role.FLEET_MANAGER));

  protected readonly displayedColumns = computed(() => {
    const columns = ['plate', 'brand', 'model', 'year', 'odometer', 'status'];
    return this.canManage() ? [...columns, 'actions'] : columns;
  });

  /** The slice of vehicles shown on the current page. */
  protected readonly pageItems = computed(() => {
    const start = this.pageIndex() * this.pageSize();
    return this.vehicles().slice(start, start + this.pageSize());
  });

  ngOnInit(): void {
    this.load();
    this.loadAttention();
  }

  /** Secondary information: if it fails the list still works, just without the warning icons. */
  private loadAttention(): void {
    this.insights.load().subscribe({
      next: (snapshot) =>
        this.attention.set(
          new Set(snapshot.insights.filter((i) => i.needsAttention).map((i) => i.vehicle.id)),
        ),
      error: () => this.attention.set(new Set()),
    });
  }

  protected load(): void {
    this.loading.set(true);
    this.vehicleService.getAll().subscribe({
      next: (vehicles) => {
        this.vehicles.set(vehicles);
        this.pageIndex.set(0);
        this.loading.set(false);
      },
      error: (error: unknown) => {
        this.loading.set(false);
        this.notifications.error(error, 'vehicles.loadError');
      },
    });
  }

  protected onPage(event: PageEvent): void {
    this.pageIndex.set(event.pageIndex);
    this.pageSize.set(event.pageSize);
  }

  protected goToNew(): void {
    void this.router.navigate(['/vehicles', 'new']);
  }

  /** PATCH /vehicles/{id}/status (fleet managers). */
  protected changeStatus(vehicle: Vehicle, status: VehicleStatus): void {
    if (status === vehicle.status) {
      return;
    }
    this.vehicleService.changeStatus(vehicle.id, status).subscribe({
      next: (updated) => {
        this.vehicles.update((list) => list.map((v) => (v.id === updated.id ? updated : v)));
        this.notifications.success('vehicles.statusChanged', { plate: updated.plate });
      },
      error: (error: unknown) => this.notifications.error(error, 'vehicles.statusError'),
    });
  }

  protected async remove(vehicle: Vehicle): Promise<void> {
    const confirmed = await this.confirmDialog.open({
      title: this.translate.instant('vehicles.deleteTitle'),
      message: this.translate.instant('vehicles.deleteMessage', { plate: vehicle.plate }),
      confirmLabel: this.translate.instant('common.delete'),
      destructive: true,
    });
    if (!confirmed) {
      return;
    }
    this.vehicleService.delete(vehicle.id).subscribe({
      next: () => {
        this.vehicles.update((list) => list.filter((v) => v.id !== vehicle.id));
        // Step back a page when the last item of the last page was removed.
        const lastPage = Math.max(0, Math.ceil(this.vehicles().length / this.pageSize()) - 1);
        if (this.pageIndex() > lastPage) {
          this.pageIndex.set(lastPage);
        }
        this.notifications.success('vehicles.deleted', { plate: vehicle.plate });
      },
      error: (error: unknown) => this.notifications.error(error, 'vehicles.deleteError'),
    });
  }
}
