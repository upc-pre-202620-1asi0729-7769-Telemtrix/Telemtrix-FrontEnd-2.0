import { Injectable, inject } from '@angular/core';
import { MatDialog } from '@angular/material/dialog';
import { firstValueFrom } from 'rxjs';

import { ConfirmDialogComponent, ConfirmDialogData } from './confirm-dialog.component';

@Injectable({ providedIn: 'root' })
export class ConfirmDialogService {
  private readonly dialog = inject(MatDialog);

  /**
   * Opens the confirmation dialog. Resolves true only when the user presses Confirm;
   * Cancel, Escape and clicking outside resolve false.
   */
  async open(data: ConfirmDialogData): Promise<boolean> {
    const dialogRef = this.dialog.open<ConfirmDialogComponent, ConfirmDialogData, boolean>(
      ConfirmDialogComponent,
      { data, width: '420px', maxWidth: '92vw' },
    );
    const result = await firstValueFrom(dialogRef.afterClosed());
    return result === true;
  }
}
