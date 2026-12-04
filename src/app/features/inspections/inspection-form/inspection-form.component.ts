import { ChangeDetectionStrategy, Component, OnInit, inject, signal } from '@angular/core';
import {
  AbstractControl,
  FormArray,
  FormBuilder,
  FormControl,
  FormGroup,
  ReactiveFormsModule,
  ValidationErrors,
  ValidatorFn,
  Validators,
} from '@angular/forms';
import { MatButtonModule } from '@angular/material/button';
import { MatCardModule } from '@angular/material/card';
import { MatFormFieldModule } from '@angular/material/form-field';
import { MatIconModule } from '@angular/material/icon';
import { MatInputModule } from '@angular/material/input';
import { MatProgressSpinnerModule } from '@angular/material/progress-spinner';
import { MatSelectModule } from '@angular/material/select';
import { ActivatedRoute, Router, RouterLink } from '@angular/router';
import { TranslatePipe, TranslateService } from '@ngx-translate/core';

import { CheckStatus, Inspection } from '../../../core/models/inspection.model';
import { Role } from '../../../core/models/user.model';
import { Vehicle } from '../../../core/models/vehicle.model';
import { AuthService } from '../../../core/services/auth.service';
import { failedItemNames } from '../../../core/services/fleet-insights.service';
import { InspectionService } from '../../../core/services/inspection.service';
import { NotificationService } from '../../../core/services/notification.service';
import { VehicleService } from '../../../core/services/vehicle.service';
import { getFormErrorMessage } from '../../../core/utils/form-errors';
import { ConfirmDialogService } from '../../../shared/components/confirm-dialog/confirm-dialog.service';
import { LoadingSpinnerComponent } from '../../../shared/components/loading-spinner/loading-spinner.component';

type ItemGroup = FormGroup<{
  name: FormControl<string>;
  status: FormControl<CheckStatus>;
}>;

/** Item names must be unique (case-insensitive), like in the backend. */
const uniqueItemNames: ValidatorFn = (control: AbstractControl): ValidationErrors | null => {
  const names = (control as FormArray<ItemGroup>).controls
    .map((group) => group.controls.name.value.trim().toLowerCase())
    .filter((name) => name !== '');
  return new Set(names).size === names.length ? null : { duplicateItems: true };
};

/** Registers an inspection with a dynamic list of checked items. The inspector is taken from the JWT. */
@Component({
  selector: 'app-inspection-form',
  imports: [
    ReactiveFormsModule,
    RouterLink,
    MatCardModule,
    MatFormFieldModule,
    MatInputModule,
    MatSelectModule,
    MatButtonModule,
    MatIconModule,
    MatProgressSpinnerModule,
    TranslatePipe,
    LoadingSpinnerComponent,
  ],
  templateUrl: './inspection-form.component.html',
  styleUrl: './inspection-form.component.css',
  changeDetection: ChangeDetectionStrategy.OnPush,
})
export class InspectionFormComponent implements OnInit {
  private readonly fb = inject(FormBuilder);
  private readonly inspectionService = inject(InspectionService);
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

  protected readonly checkStatuses = Object.values(CheckStatus);
  protected readonly maxObservations = 1000;

  protected readonly items = this.fb.array<ItemGroup>([this.newItem()], {
    validators: [uniqueItemNames],
  });

  protected readonly form = this.fb.group({
    vehicleId: this.fb.control<number | null>(null, [Validators.required]),
    items: this.items,
    observations: this.fb.nonNullable.control('', [Validators.maxLength(this.maxObservations)]),
  });

  constructor() {
    // Opened from a vehicle's page or from an incident: the vehicle comes pre-selected (?vehicleId=).
    const vehicleId = Number(this.route.snapshot.queryParamMap.get('vehicleId'));
    if (vehicleId > 0) {
      this.form.controls.vehicleId.setValue(vehicleId);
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

  protected addItem(): void {
    this.items.push(this.newItem());
    this.items.markAsDirty();
  }

  protected removeItem(index: number): void {
    if (this.items.length > 1) {
      this.items.removeAt(index);
      this.items.markAsDirty();
    }
  }

  /**
   * An inspection with failed items asks for follow-up: a fleet manager can schedule corrective maintenance
   * right away, with the failed items as the description. Otherwise the user lands on the vehicle's page.
   */
  private async afterCreate(inspection: Inspection): Promise<void> {
    if (inspection.hasFailures && this.authService.hasRole(Role.FLEET_MANAGER)) {
      const items = failedItemNames(inspection);
      const confirmed = await this.confirmDialog.open({
        title: this.translate.instant('links.inspectionToMaintenanceTitle'),
        message: this.translate.instant('links.inspectionToMaintenanceMessage', { items }),
        confirmLabel: this.translate.instant('links.inspectionToMaintenanceConfirm'),
        cancelLabel: this.translate.instant('links.notNow'),
      });
      if (confirmed) {
        await this.router.navigate(['/maintenance', 'new'], {
          queryParams: {
            vehicleId: inspection.vehicleId,
            type: 'CORRECTIVE',
            description: this.translate.instant('links.fromInspection', { items }).slice(0, 500),
          },
        });
        return;
      }
    }
    await this.router.navigate(['/vehicles', inspection.vehicleId]);
  }

  protected errorOf(name: 'vehicleId' | 'observations'): string {
    return getFormErrorMessage(this.form.controls[name], this.translate);
  }

  protected itemNameError(group: ItemGroup): string {
    return getFormErrorMessage(group.controls.name, this.translate);
  }

  protected submit(): void {
    if (this.form.invalid) {
      this.form.markAllAsTouched();
      return;
    }
    const value = this.form.getRawValue();
    const observations = value.observations.trim();
    this.saving.set(true);
    this.inspectionService
      .create({
        vehicleId: value.vehicleId as number,
        items: value.items.map((item) => ({ name: item.name.trim(), status: item.status })),
        observations: observations === '' ? null : observations,
      })
      .subscribe({
        next: (inspection) => {
          this.saving.set(false);
          this.notifications.success('inspections.created');
          void this.afterCreate(inspection);
        },
        error: (error: unknown) => {
          this.saving.set(false);
          this.notifications.error(error, 'inspections.saveError');
        },
      });
  }

  private newItem(): ItemGroup {
    return this.fb.nonNullable.group({
      name: ['', [Validators.required]],
      status: [CheckStatus.OK],
    });
  }
}
