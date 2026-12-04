import { DatePipe, DecimalPipe } from '@angular/common';
import { ChangeDetectionStrategy, Component, DestroyRef, computed, inject, signal } from '@angular/core';
import { takeUntilDestroyed, toObservable } from '@angular/core/rxjs-interop';
import { FormBuilder, ReactiveFormsModule, Validators } from '@angular/forms';
import { MatButtonModule } from '@angular/material/button';
import { MatCardModule } from '@angular/material/card';
import { MatFormFieldModule } from '@angular/material/form-field';
import { MatIconModule } from '@angular/material/icon';
import { MatInputModule } from '@angular/material/input';
import { MatProgressSpinnerModule } from '@angular/material/progress-spinner';
import { MatSelectModule } from '@angular/material/select';
import { MatTableModule } from '@angular/material/table';
import { ActivatedRoute, RouterLink } from '@angular/router';
import { TranslatePipe, TranslateService } from '@ngx-translate/core';
import { EMPTY, Subject, Subscription, catchError, interval, merge, startWith, switchMap, tap } from 'rxjs';

import { RecordTelemetryRequest, Telemetry } from '../../../core/models/telemetry.model';
import { Vehicle } from '../../../core/models/vehicle.model';
import { NotificationService } from '../../../core/services/notification.service';
import { TelemetryService } from '../../../core/services/telemetry.service';
import { VehicleService } from '../../../core/services/vehicle.service';
import { getFormErrorMessage } from '../../../core/utils/form-errors';
import { EmptyStateComponent } from '../../../shared/components/empty-state/empty-state.component';
import { LoadingSpinnerComponent } from '../../../shared/components/loading-spinner/loading-spinner.component';

const REFRESH_MS = 5000;
const ROWS = 20;

/** Readings beyond these limits raise an alert on the page. */
const MAX_TEMPERATURE = 105;
const MIN_FUEL = 15;
const MAX_SPEED = 100;

/** Where a simulated vehicle starts when it has no readings yet (Lima). */
const START_LATITUDE = -12.0464;
const START_LONGITUDE = -77.0428;

type FieldName = 'speed' | 'fuelLevel' | 'engineTemperature' | 'latitude' | 'longitude';
type AlertKind = 'temperature' | 'fuel' | 'speed';

interface TelemetryAlert {
  kind: AlertKind;
  icon: string;
  /** Pre-filled incident, so the alert turns into a report in one click. */
  incidentParams: Record<string, string>;
  text: string;
}

const clamp = (value: number, min: number, max: number): number => Math.min(max, Math.max(min, value));
const jitter = (amount: number): number => (Math.random() - 0.5) * 2 * amount;
const round = (value: number, decimals = 1): number => Number(value.toFixed(decimals));

/**
 * Telemetry of one vehicle: record a reading by hand, or turn on the simulator that sends one every 5 seconds
 * (there is no real device here). The table refreshes every 5 seconds and the latest reading is checked against
 * limits; an alert can be turned into an incident report right away.
 * Changing the vehicle cancels the previous polling (switchMap) and stops the simulator; leaving the page stops both.
 */
@Component({
  selector: 'app-telemetry-live',
  imports: [
    DatePipe,
    DecimalPipe,
    ReactiveFormsModule,
    RouterLink,
    MatButtonModule,
    MatCardModule,
    MatFormFieldModule,
    MatInputModule,
    MatProgressSpinnerModule,
    MatSelectModule,
    MatTableModule,
    MatIconModule,
    TranslatePipe,
    EmptyStateComponent,
    LoadingSpinnerComponent,
  ],
  templateUrl: './telemetry-live.component.html',
  styleUrl: './telemetry-live.component.css',
  changeDetection: ChangeDetectionStrategy.OnPush,
})
export class TelemetryLiveComponent {
  private readonly fb = inject(FormBuilder);
  private readonly telemetryService = inject(TelemetryService);
  private readonly vehicleService = inject(VehicleService);
  private readonly route = inject(ActivatedRoute);
  private readonly notifications = inject(NotificationService);
  private readonly translate = inject(TranslateService);
  private readonly destroyRef = inject(DestroyRef);

  protected readonly vehicles = signal<Vehicle[]>([]);
  protected readonly vehicleId = signal<number | null>(null);
  protected readonly readings = signal<Telemetry[]>([]);
  protected readonly loadingVehicles = signal(true);
  protected readonly loadingReadings = signal(false);
  protected readonly lastUpdate = signal<Date | null>(null);
  protected readonly saving = signal(false);
  protected readonly simulating = signal(false);

  protected readonly displayedColumns = [
    'timestamp',
    'speed',
    'fuelLevel',
    'engineTemperature',
    'latitude',
    'longitude',
  ];

  protected readonly form = this.fb.group({
    speed: this.fb.control<number | null>(null, [Validators.required, Validators.min(0)]),
    fuelLevel: this.fb.control<number | null>(null, [Validators.required, Validators.min(0), Validators.max(100)]),
    engineTemperature: this.fb.control<number | null>(null, [
      Validators.required,
      Validators.min(0),
      Validators.max(200),
    ]),
    latitude: this.fb.control<number | null>(START_LATITUDE, [
      Validators.required,
      Validators.min(-90),
      Validators.max(90),
    ]),
    longitude: this.fb.control<number | null>(START_LONGITUDE, [
      Validators.required,
      Validators.min(-180),
      Validators.max(180),
    ]),
  });

  protected readonly latest = computed(() => this.readings()[0] ?? null);

  /** Alerts on the latest reading; each one can be reported as an incident. */
  protected readonly alerts = computed<TelemetryAlert[]>(() => {
    const reading = this.latest();
    const vehicleId = this.vehicleId();
    if (!reading || vehicleId === null) {
      return [];
    }
    const alert = (
      kind: AlertKind,
      icon: string,
      severity: string,
      params: Record<string, number>,
    ): TelemetryAlert => {
      const text = this.translate.instant(`telemetry.alert.${kind}`, params);
      return {
        kind,
        icon,
        text,
        incidentParams: {
          vehicleId: String(vehicleId),
          severity,
          description: this.translate.instant('telemetry.alert.incidentText', { text }).slice(0, 500),
        },
      };
    };
    const result: TelemetryAlert[] = [];
    if (reading.engineTemperature > MAX_TEMPERATURE) {
      result.push(alert('temperature', 'device_thermostat', 'HIGH', { value: reading.engineTemperature, limit: MAX_TEMPERATURE }));
    }
    if (reading.fuelLevel < MIN_FUEL) {
      result.push(alert('fuel', 'local_gas_station', 'MEDIUM', { value: reading.fuelLevel, limit: MIN_FUEL }));
    }
    if (reading.speed > MAX_SPEED) {
      result.push(alert('speed', 'speed', 'MEDIUM', { value: reading.speed, limit: MAX_SPEED }));
    }
    return result;
  });

  /** Asks the polling to reload right now (after a reading is posted). */
  private readonly reload = new Subject<void>();
  private simulation: Subscription | null = null;
  /** True after a failed refresh, so the error is shown once and not every 5 seconds. */
  private hasFailed = false;

  constructor() {
    this.destroyRef.onDestroy(() => this.stopSimulation());

    this.vehicleService
      .getAll()
      .pipe(takeUntilDestroyed())
      .subscribe({
        next: (vehicles) => {
          this.vehicles.set(vehicles);
          this.loadingVehicles.set(false);
          // ?vehicleId= (from a vehicle's page) picks the vehicle; otherwise the first one.
          const requested = Number(this.route.snapshot.queryParamMap.get('vehicleId'));
          const preselected = vehicles.find((vehicle) => vehicle.id === requested) ?? vehicles[0];
          if (preselected) {
            this.vehicleId.set(preselected.id);
          }
        },
        error: (error: unknown) => {
          this.loadingVehicles.set(false);
          this.notifications.error(error, 'vehicles.loadError');
        },
      });

    toObservable(this.vehicleId)
      .pipe(
        tap((id) => {
          this.stopSimulation();
          this.readings.set([]);
          this.lastUpdate.set(null);
          this.hasFailed = false;
          this.loadingReadings.set(id !== null);
        }),
        switchMap((id) =>
          id === null
            ? EMPTY
            : merge(interval(REFRESH_MS).pipe(startWith(0)), this.reload).pipe(
                switchMap(() =>
                  this.telemetryService.getByVehicle(id, 0, ROWS).pipe(
                    catchError((error: unknown) => {
                      this.loadingReadings.set(false);
                      if (!this.hasFailed) {
                        this.hasFailed = true;
                        this.notifications.error(error, 'telemetry.loadError');
                      }
                      // Swallow the error so the polling keeps running.
                      return EMPTY;
                    }),
                  ),
                ),
              ),
        ),
        takeUntilDestroyed(),
      )
      .subscribe((page) => {
        this.hasFailed = false;
        const firstLoad = this.readings().length === 0;
        this.readings.set(page.content);
        this.lastUpdate.set(new Date());
        this.loadingReadings.set(false);
        // The first reading of a vehicle seeds the form so a manual entry starts from where it is.
        if (firstLoad && page.content[0]) {
          this.seedForm(page.content[0]);
        }
      });
  }

  protected selectVehicle(id: number): void {
    this.vehicleId.set(id);
  }

  protected errorOf(name: FieldName): string {
    return getFormErrorMessage(this.form.controls[name], this.translate);
  }

  /** Records the typed reading for the selected vehicle. */
  protected submit(): void {
    const vehicleId = this.vehicleId();
    if (vehicleId === null || this.saving()) {
      return;
    }
    if (this.form.invalid) {
      this.form.markAllAsTouched();
      return;
    }
    const value = this.form.getRawValue();
    this.saving.set(true);
    this.send({
      vehicleId,
      latitude: value.latitude as number,
      longitude: value.longitude as number,
      speed: value.speed as number,
      fuelLevel: value.fuelLevel as number,
      engineTemperature: value.engineTemperature as number,
    }).add(() => this.saving.set(false));
  }

  protected toggleSimulation(): void {
    if (this.simulating()) {
      this.stopSimulation();
      return;
    }
    const vehicleId = this.vehicleId();
    if (vehicleId === null) {
      return;
    }
    this.simulating.set(true);
    this.simulation = interval(REFRESH_MS)
      .pipe(startWith(0))
      .subscribe(() => {
        const next = this.nextSimulatedReading(vehicleId);
        this.seedForm(next);
        this.send(next, true);
      });
  }

  private stopSimulation(): void {
    this.simulation?.unsubscribe();
    this.simulation = null;
    this.simulating.set(false);
  }

  /** Posts a reading and reloads the table. A failed simulated reading stops the simulator (it would just repeat). */
  private send(request: RecordTelemetryRequest, simulated = false): Subscription {
    return this.telemetryService.record(request).subscribe({
      next: () => {
        this.reload.next();
        if (!simulated) {
          this.notifications.success('telemetry.recorded');
        }
      },
      error: (error: unknown) => {
        if (simulated) {
          this.stopSimulation();
        }
        this.notifications.error(error, 'telemetry.recordError');
      },
    });
  }

  /** Random walk from the latest reading: the vehicle moves, burns fuel and its engine warms up and cools down. */
  private nextSimulatedReading(vehicleId: number): RecordTelemetryRequest {
    const last = this.latest();
    const speed = clamp((last?.speed ?? 40) + jitter(25), 0, 130);
    return {
      vehicleId,
      latitude: round((last?.latitude ?? START_LATITUDE) + jitter(0.0015), 6),
      longitude: round((last?.longitude ?? START_LONGITUDE) + jitter(0.0015), 6),
      speed: round(speed),
      fuelLevel: round(clamp((last?.fuelLevel ?? 80) - Math.random() * 1.2, 0, 100)),
      engineTemperature: round(clamp((last?.engineTemperature ?? 85) + jitter(6) + (speed - 50) * 0.03, 60, 130)),
    };
  }

  private seedForm(
    reading: Pick<RecordTelemetryRequest, 'speed' | 'fuelLevel' | 'engineTemperature' | 'latitude' | 'longitude'>,
  ): void {
    this.form.patchValue({
      speed: reading.speed,
      fuelLevel: reading.fuelLevel,
      engineTemperature: reading.engineTemperature,
      latitude: reading.latitude,
      longitude: reading.longitude,
    });
  }
}
