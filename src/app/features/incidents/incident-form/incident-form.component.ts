import { ChangeDetectionStrategy, Component, OnInit, inject, signal } from '@angular/core';
import { FormBuilder, ReactiveFormsModule, Validators } from '@angular/forms';
import { MatButtonModule } from '@angular/material/button';
import { MatCardModule } from '@angular/material/card';
import { MatFormFieldModule } from '@angular/material/form-field';
import { MatInputModule } from '@angular/material/input';
import { MatProgressSpinnerModule } from '@angular/material/progress-spinner';
import { MatSelectModule } from '@angular/material/select';
import { ActivatedRoute, Router, RouterLink } from '@angular/router';
import { TranslatePipe, TranslateService } from '@ngx-translate/core';

import { Incident, Severity } from '../../../core/models/incident.model';
import { Role } from '../../../core/models/user.model';
import { Vehicle } from '../../../core/models/vehicle.model';
import { AuthService } from '../../../core/services/auth.service';
import { IncidentService } from '../../../core/services/incident.service';
import { NotificationService } from '../../../core/services/notification.service';
import { VehicleService } from '../../../core/services/vehicle.service';
import { getFormErrorMessage } from '../../../core/utils/form-errors';
import { maintenanceParamsForIncident } from '../../../core/services/fleet-insights.service';
import { ConfirmDialogService } from '../../../shared/components/confirm-dialog/confirm-dialog.service';
import { LoadingSpinnerComponent } from '../../../shared/components/loading-spinner/loading-spinner.component';

type FieldName = 'vehicleId' | 'description' | 'severity';

/** Reports an incident. The driver is taken from the JWT by the backend. */
@Component({
  selector: 'app-incident-form',
  imports: [
    ReactiveFormsModule,
    RouterLink,
    MatCardModule,
    MatFormFieldModule,
    MatInputModule,
    MatSelectModule,
    MatButtonModule,
    MatProgressSpinnerModule,
    TranslatePipe,
    LoadingSpinnerComponent,
  ],
  templateUrl: './incident-form.component.html',
  styleUrl: './incident-form.component.css',
  changeDetection: ChangeDetectionStrategy.OnPush,
})
export class IncidentFormComponent implements OnInit {
  private readonly fb = inject(FormBuilder);
  private readonly incidentService = inject(IncidentService);
  private readonly vehicleService = inject(VehicleService);
  private readonly router = inject(Router);
  private readonly route = inject(ActivatedRoute);
  private readonly authService = inject(AuthService);
  private readonly confirmDialog = inject(ConfirmDialogService);
  private readonly notifications = inject(NotificationService);
  private readonly translate = inject(TranslateService);

  protected readonly vehicles = signal<Vehicle[]>([]);
  protected readonly loading = signal(false);
  protected readonly saving = signal(false);

  protected readonly severities = Object.values(Severity);
  protected readonly maxDescription = 500;

  protected readonly form = this.fb.group({
    vehicleId: this.fb.control<number | null>(null, [Validators.required]),
    description: this.fb.nonNullable.control('', [
      Validators.required,
      Validators.maxLength(this.maxDescription),
    ]),
    severity: this.fb.control<Severity | null>(null, [Validators.required]),
  });

  constructor() {
    // Opened from a vehicle's page: the vehicle comes pre-selected (?vehicleId=).
    const vehicleId = Number(this.route.snapshot.queryParamMap.get('vehicleId'));
    if (vehicleId > 0) {
      this.form.controls.vehicleId.setValue(vehicleId);
    }
    // Opened from a telemetry alert: description and severity come pre-filled.
    const query = this.route.snapshot.queryParamMap;
    const description = query.get('description');
    const severity = query.get('severity');
    if (description) {
      this.form.controls.description.setValue(description.slice(0, this.maxDescription));
    }
    if (severity && (this.severities as string[]).includes(severity)) {
      this.form.controls.severity.setValue(severity as Severity);
    }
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

  /**
   * Drivers only report: the incident stays OPEN until a fleet manager acts on it, so they go back to the list.
   * A fleet manager that reported a MEDIUM/HIGH incident is offered to give maintenance right away
   * (the new order will be linked to the incident).
   */
  private async afterCreate(incident: Incident): Promise<void> {
    if (this.authService.hasRole(Role.FLEET_MANAGER) && incident.severity !== Severity.LOW) {
      const confirmed = await this.confirmDialog.open({
        title: this.translate.instant('links.incidentToMaintenanceTitle'),
        message: this.translate.instant('links.incidentToMaintenanceMessage', {
          severity: this.translate.instant(`status.${incident.severity}`),
        }),
        confirmLabel: this.translate.instant('links.incidentToMaintenanceConfirm'),
        cancelLabel: this.translate.instant('links.notNow'),
      });
      if (confirmed) {
        await this.router.navigate(['/maintenance', 'new'], {
          queryParams: maintenanceParamsForIncident(incident, this.translate),
        });
        return;
      }
    }
    await this.router.navigate(['/incidents']);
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
    this.incidentService
      .create({
        vehicleId: value.vehicleId as number,
        description: value.description.trim(),
        severity: value.severity as Severity,
      })
      .subscribe({
        next: (incident) => {
          this.saving.set(false);
          this.notifications.success('incidents.created');
          void this.afterCreate(incident);
        },
        error: (error: unknown) => {
          this.saving.set(false);
          this.notifications.error(error, 'incidents.saveError');
        },
      });
  }
}
