import { ChangeDetectionStrategy, Component, OnInit, inject, signal } from '@angular/core';
import { provideNativeDateAdapter } from '@angular/material/core';
import { FormBuilder, ReactiveFormsModule, Validators } from '@angular/forms';
import { MatButtonModule } from '@angular/material/button';
import { MatCardModule } from '@angular/material/card';
import { MatDatepickerModule } from '@angular/material/datepicker';
import { MatFormFieldModule } from '@angular/material/form-field';
import { MatInputModule } from '@angular/material/input';
import { MatProgressSpinnerModule } from '@angular/material/progress-spinner';
import { MatSelectModule } from '@angular/material/select';
import { ActivatedRoute, Router, RouterLink } from '@angular/router';
import { TranslatePipe, TranslateService } from '@ngx-translate/core';

import { MaintenanceOrder, MaintenanceType } from '../../../core/models/maintenance-order.model';
import { Vehicle } from '../../../core/models/vehicle.model';
import { IncidentService } from '../../../core/services/incident.service';
import { MaintenanceService } from '../../../core/services/maintenance.service';
import { NotificationService } from '../../../core/services/notification.service';
import { VehicleService } from '../../../core/services/vehicle.service';
import { getFormErrorMessage } from '../../../core/utils/form-errors';
import { LoadingSpinnerComponent } from '../../../shared/components/loading-spinner/loading-spinner.component';

type FieldName = 'vehicleId' | 'type' | 'description' | 'scheduledDate' | 'cost';

/** Schedules a maintenance order (fleet managers only). The order starts as PENDING. */
@Component({
  selector: 'app-maintenance-form',
  imports: [
    ReactiveFormsModule,
    RouterLink,
    MatCardModule,
    MatFormFieldModule,
    MatInputModule,
    MatSelectModule,
    MatDatepickerModule,
    MatButtonModule,
    MatProgressSpinnerModule,
    TranslatePipe,
    LoadingSpinnerComponent,
  ],
  providers: [provideNativeDateAdapter()],
  templateUrl: './maintenance-form.component.html',
  styleUrl: './maintenance-form.component.css',
  changeDetection: ChangeDetectionStrategy.OnPush,
})
export class MaintenanceFormComponent implements OnInit {
  private readonly fb = inject(FormBuilder);
  private readonly maintenanceService = inject(MaintenanceService);
  private readonly incidentService = inject(IncidentService);
  private readonly vehicleService = inject(VehicleService);
  private readonly router = inject(Router);
  private readonly route = inject(ActivatedRoute);
  private readonly notifications = inject(NotificationService);
  private readonly translate = inject(TranslateService);

  protected readonly vehicles = signal<Vehicle[]>([]);
  protected readonly loading = signal(false);
  /** Incident this order is being created for (opened from "Give maintenance"). Linked once the order exists. */
  protected readonly incidentId = signal<number | null>(null);
  protected readonly saving = signal(false);

  protected readonly types = Object.values(MaintenanceType);
  protected readonly maxDescription = 500;

  protected readonly form = this.fb.group({
    vehicleId: this.fb.control<number | null>(null, [Validators.required]),
    type: this.fb.control<MaintenanceType | null>(null, [Validators.required]),
    description: this.fb.nonNullable.control('', [
      Validators.required,
      Validators.maxLength(this.maxDescription),
    ]),
    scheduledDate: this.fb.control<Date | null>(null, [Validators.required]),
    cost: this.fb.control<number | null>(null, [Validators.required, Validators.min(0)]),
  });

  constructor() {
    // Opened from an incident, an inspection or a vehicle: vehicle, type and description come pre-filled.
    const query = this.route.snapshot.queryParamMap;
    const vehicleId = Number(query.get('vehicleId'));
    const type = query.get('type');
    const incidentId = Number(query.get('incidentId'));
    this.incidentId.set(incidentId > 0 ? incidentId : null);
    this.form.patchValue({
      vehicleId: vehicleId > 0 ? vehicleId : null,
      type: type && (this.types as string[]).includes(type) ? (type as MaintenanceType) : null,
      description: (query.get('description') ?? '').slice(0, this.maxDescription),
    });
  }

  ngOnInit(): void {
    this.loading.set(true);
    this.vehicleService.getAll().subscribe({
      next: (vehicles) => {
        this.vehicles.set(vehicles);
        this.loading.set(false);
      },
      error: (error: unknown) => {
        this.loading.set(false);
        this.notifications.error(error, 'vehicles.loadError');
      },
    });
  }

  protected errorOf(name: FieldName): string {
    return getFormErrorMessage(this.form.controls[name], this.translate);
  }

  protected submit(): void {
    if (this.form.invalid) {
      this.form.markAllAsTouched();
      return;
    }
    const value = this.form.getRawValue();
    this.saving.set(true);
    this.maintenanceService
      .create({
        vehicleId: value.vehicleId as number,
        type: value.type as MaintenanceType,
        description: value.description.trim(),
        scheduledDate: (value.scheduledDate as Date).toISOString(),
        cost: value.cost as number,
      })
      .subscribe({
        next: (order) => this.afterCreate(order),
        error: (error: unknown) => {
          this.saving.set(false);
          this.notifications.error(error, 'maintenance.saveError');
        },
      });
  }

  /** Links the new order to the incident it was created for; the fleet manager decided this, nothing is inferred. */
  private afterCreate(order: MaintenanceOrder): void {
    const incidentId = this.incidentId();
    if (incidentId === null) {
      this.finish('maintenance.created', '/maintenance');
      return;
    }
    this.incidentService.assignMaintenanceOrder(incidentId, order.id).subscribe({
      next: () => this.finish('maintenance.createdForIncident', '/incidents'),
      error: (error: unknown) => {
        // The order exists; only the link failed. Say so instead of pretending everything worked.
        this.saving.set(false);
        this.notifications.error(error, 'maintenance.linkError');
        void this.router.navigate(['/maintenance']);
      },
    });
  }

  private finish(messageKey: string, route: string): void {
    this.saving.set(false);
    this.notifications.success(messageKey);
    void this.router.navigate([route]);
  }
}
