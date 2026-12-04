import { ChangeDetectionStrategy, Component, input, model } from '@angular/core';
import { TranslatePipe } from '@ngx-translate/core';

export interface SegmentOption {
  value: string;
  /** Translation key of the label. */
  labelKey: string;
  count?: number;
}

/** A small "tabs" control to filter a list (for example Active / Resolved / All), with a counter per option. */
@Component({
  selector: 'app-segmented-filter',
  imports: [TranslatePipe],
  templateUrl: './segmented-filter.component.html',
  styleUrl: './segmented-filter.component.css',
  changeDetection: ChangeDetectionStrategy.OnPush,
})
export class SegmentedFilterComponent {
  readonly options = input.required<readonly SegmentOption[]>();
  readonly selected = model.required<string>();
}
