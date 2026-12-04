import { ChangeDetectionStrategy, Component, computed, input } from '@angular/core';
import { MatChipsModule } from '@angular/material/chips';
import { TranslatePipe } from '@ngx-translate/core';

type Tone = 'green' | 'orange' | 'red' | 'gray' | 'blue';

const TONES: Readonly<Record<string, Tone>> = {
  // Vehicle status
  AVAILABLE: 'green',
  IN_MAINTENANCE: 'orange',
  OUT_OF_SERVICE: 'red',
  // Maintenance status
  PENDING: 'gray',
  IN_PROGRESS: 'blue',
  COMPLETED: 'green',
  // Incident severity
  LOW: 'green',
  MEDIUM: 'orange',
  HIGH: 'red',
  // Inspection check status
  OK: 'green',
  FAIL: 'red',
  // Maintenance type
  PREVENTIVE: 'blue',
  CORRECTIVE: 'orange',
  // User role
  DRIVER: 'blue',
  FLEET_MANAGER: 'green',
};

/**
 * Colored chip for any backend status/severity/check value.
 * The label comes from the "status.<VALUE>" translation key; unknown values are shown as they are, in gray.
 */
@Component({
  selector: 'app-status-chip',
  imports: [MatChipsModule, TranslatePipe],
  templateUrl: './status-chip.component.html',
  styleUrl: './status-chip.component.css',
  changeDetection: ChangeDetectionStrategy.OnPush,
})
export class StatusChipComponent {
  readonly status = input.required<string>();

  protected readonly known = computed(() => this.status() in TONES);
  protected readonly tone = computed<Tone>(() => TONES[this.status()] ?? 'gray');
  protected readonly labelKey = computed(() => `status.${this.status()}`);
}
