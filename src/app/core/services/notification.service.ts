import { Injectable, inject } from '@angular/core';
import { MatSnackBar } from '@angular/material/snack-bar';
import { TranslateService } from '@ngx-translate/core';

import { getApiErrorMessage, isNetworkError } from '../utils/api-error';

/**
 * Thin wrapper over MatSnackBar: translates keys and turns backend errors into readable messages.
 */
@Injectable({ providedIn: 'root' })
export class NotificationService {
  private readonly snackBar = inject(MatSnackBar);
  private readonly translate = inject(TranslateService);

  success(messageKey: string, params?: Record<string, unknown>): void {
    this.open(this.translate.instant(messageKey, params), 'snack-success', 3500);
  }

  /** Shows the backend message when there is one, a network message when offline, or the fallback. */
  error(error: unknown, fallbackKey = 'errors.generic'): void {
    const message = isNetworkError(error)
      ? this.translate.instant('errors.network')
      : (getApiErrorMessage(error) ?? this.translate.instant(fallbackKey));
    this.open(message, 'snack-error', 6000);
  }

  private open(message: string, panelClass: string, duration: number): void {
    this.snackBar.open(message, this.translate.instant('common.close'), {
      duration,
      horizontalPosition: 'end',
      verticalPosition: 'top',
      panelClass: [panelClass],
    });
  }
}
