import { AbstractControl } from '@angular/forms';
import { TranslateService } from '@ngx-translate/core';

/**
 * Translated message for the first validation error of a control ('' when valid).
 * Mirrors the backend jakarta.validation constraints.
 * @param patternKey translation key used for the "pattern" error (for example the plate format)
 */
export function getFormErrorMessage(
  control: AbstractControl | null,
  translate: TranslateService,
  patternKey = 'validation.pattern',
): string {
  const errors = control?.errors;
  if (!errors) {
    return '';
  }
  if (errors['required']) {
    return translate.instant('validation.required');
  }
  if (errors['email']) {
    return translate.instant('validation.email');
  }
  if (errors['min']) {
    return translate.instant('validation.min', { min: errors['min'].min });
  }
  if (errors['max']) {
    return translate.instant('validation.max', { max: errors['max'].max });
  }
  if (errors['minlength']) {
    return translate.instant('validation.minlength', { min: errors['minlength'].requiredLength });
  }
  if (errors['maxlength']) {
    return translate.instant('validation.maxlength', { max: errors['maxlength'].requiredLength });
  }
  if (errors['pattern']) {
    return translate.instant(patternKey);
  }
  return translate.instant('validation.invalid');
}
