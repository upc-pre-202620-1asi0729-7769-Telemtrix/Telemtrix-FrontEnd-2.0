import { ChangeDetectionStrategy, Component, OnInit, computed, inject, input, signal } from '@angular/core';
import { FormBuilder, ReactiveFormsModule, Validators } from '@angular/forms';
import { MatButtonModule } from '@angular/material/button';
import { MatCardModule } from '@angular/material/card';
import { MatFormFieldModule } from '@angular/material/form-field';
import { MatIconModule } from '@angular/material/icon';
import { MatInputModule } from '@angular/material/input';
import { MatProgressSpinnerModule } from '@angular/material/progress-spinner';
import { MatSelectModule } from '@angular/material/select';
import { Router, RouterLink } from '@angular/router';
import { TranslatePipe, TranslateService } from '@ngx-translate/core';

import { Vehicle, VehicleStatus } from '../../../core/models/vehicle.model';
import { NotificationService } from '../../../core/services/notification.service';
import { VehicleService } from '../../../core/services/vehicle.service';
import { getFormErrorMessage } from '../../../core/utils/form-errors';
import { LoadingSpinnerComponent } from '../../../shared/components/loading-spinner/loading-spinner.component';

/** Same pattern as the backend: 2-4 alphanumerics, a dash, 3-6 alphanumerics (for example ABC-123). */
const PLATE_PATTERN = /^[A-Za-z0-9]{2,4}-[A-Za-z0-9]{3,6}$/;
const MIN_YEAR = 1950;

type FieldName = 'plate' | 'brand' | 'model' | 'year' | 'odometer';

/** Creates or edits a vehicle. Edit mode is active when the route has an :id parameter. */
@Component({
  selector: 'app-vehicle-form',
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
  templateUrl: './vehicle-form.component.html',
  styleUrl: './vehicle-form.component.css',
  changeDetection: ChangeDetectionStrategy.OnPush,
})
export class VehicleFormComponent implements OnInit {
  private readonly fb = inject(FormBuilder);
  private readonly vehicleService = inject(VehicleService);
  private readonly router = inject(Router);
  private readonly notifications = inject(NotificationService);
  private readonly translate = inject(TranslateService);

  /** Route parameter (withComponentInputBinding). Absent when creating. */
  readonly id = input<string>();

  protected readonly vehicleId = computed(() => {
    const raw = this.id();
    return raw === undefined ? null : Number(raw);
  });
  protected readonly isEdit = computed(() => this.vehicleId() !== null);

  protected readonly loading = signal(false);
  protected readonly saving = signal(false);

  protected readonly statuses = Object.values(VehicleStatus);
  /** The backend domain rejects years later than next year. */
  protected readonly maxYear = new Date().getFullYear() + 1;

  protected readonly form = this.fb.nonNullable.group({
    plate: ['', [Validators.required, Validators.pattern(PLATE_PATTERN)]],
    brand: ['', [Validators.required, Validators.maxLength(60)]],
    model: ['', [Validators.required, Validators.maxLength(60)]],
    year: this.fb.control<number | null>(null, [
      Validators.required,
      Validators.min(MIN_YEAR),
      Validators.max(this.maxYear),
    ]),
    odometer: this.fb.control<number | null>(0, [Validators.required, Validators.min(0)]),
    status: this.fb.nonNullable.control<VehicleStatus>(VehicleStatus.AVAILABLE),
  });

  ngOnInit(): void {
    const id = this.vehicleId();
    if (id === null) {
      return;
    }
    if (Number.isNaN(id)) {
      void this.router.navigate(['/vehicles']);
      return;
    }
    // The status is changed through maintenance orders / the status endpoint, not from this form.
    this.form.controls.status.disable();
    this.loading.set(true);
    this.vehicleService.getById(id).subscribe({
      next: (vehicle) => {
        this.fillForm(vehicle);
        this.loading.set(false);
      },
      error: (error: unknown) => {
        this.loading.set(false);
        this.notifications.error(error, 'vehicles.loadError');
        void this.router.navigate(['/vehicles']);
      },
    });
  }

  protected errorOf(name: FieldName): string {
    const patternKey = name === 'plate' ? 'validation.plate' : 'validation.pattern';
    return getFormErrorMessage(this.form.controls[name], this.translate, patternKey);
  }

  protected submit(): void {
    if (this.form.invalid) {
      this.form.markAllAsTouched();
      return;
    }
    const value = this.form.getRawValue();
    const base = {
      plate: value.plate.trim().toUpperCase(),
      brand: value.brand.trim(),
      model: value.model.trim(),
      year: value.year as number,
    };
    const id = this.vehicleId();
    this.saving.set(true);

    const request$ =
      id === null
        ? this.vehicleService.create({
            ...base,
            odometer: value.odometer as number,
            status: value.status,
          })
        : this.vehicleService.update(id, { ...base, odometer: value.odometer });

    request$.subscribe({
      next: (vehicle) => {
        this.saving.set(false);
        this.notifications.success(id === null ? 'vehicles.created' : 'vehicles.updated', {
          plate: vehicle.plate,
        });
        void this.router.navigate(['/vehicles']);
      },
      error: (error: unknown) => {
        this.saving.set(false);
        this.notifications.error(error, 'vehicles.saveError');
      },
    });
  }

  private fillForm(vehicle: Vehicle): void {
    this.form.patchValue({
      plate: vehicle.plate,
      brand: vehicle.brand,
      model: vehicle.model,
      year: vehicle.year,
      odometer: vehicle.odometer,
      status: vehicle.status,
    });
    // The odometer cannot go backwards.
    this.form.controls.odometer.setValidators([Validators.required, Validators.min(vehicle.odometer)]);
    this.form.controls.odometer.updateValueAndValidity();
  }
}
