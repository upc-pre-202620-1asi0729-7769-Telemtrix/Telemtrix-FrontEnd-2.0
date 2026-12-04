import { HttpErrorResponse } from '@angular/common/http';

import { ProblemDetail } from '../models/common.model';

/** True when the request never reached the server (offline, CORS, backend down). */
export function isNetworkError(error: unknown): boolean {
  return error instanceof HttpErrorResponse && error.status === 0;
}

/**
 * Extracts a user-facing message from a backend RFC 9457 error.
 * Field errors (validation) win over "detail"; returns null when the body has nothing usable.
 * The backend localizes these messages using the Accept-Language header sent by the interceptor.
 */
export function getApiErrorMessage(error: unknown): string | null {
  if (!(error instanceof HttpErrorResponse)) {
    return null;
  }
  const body = error.error as Partial<ProblemDetail> | string | null;
  if (!body || typeof body !== 'object') {
    return null;
  }
  const fieldErrors = body.errors ? Object.values(body.errors).filter(Boolean) : [];
  if (fieldErrors.length > 0) {
    return fieldErrors.join(' · ');
  }
  return typeof body.detail === 'string' && body.detail.trim() !== '' ? body.detail : null;
}
