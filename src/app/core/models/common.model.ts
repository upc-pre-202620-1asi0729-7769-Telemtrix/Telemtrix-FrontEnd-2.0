/**
 * Mirrors the backend PageResource<T> (zero-based page index).
 */
export interface PageResponse<T> {
  content: T[];
  page: number;
  size: number;
  totalElements: number;
  totalPages: number;
}

/**
 * Mirrors the backend MessageResource (returned by DELETE endpoints).
 */
export interface MessageResponse {
  message: string;
}

/**
 * RFC 9457 problem details returned by the backend on errors (application/problem+json).
 */
export interface ProblemDetail {
  type?: string;
  title?: string;
  status: number;
  detail?: string;
  instance?: string;
  /** Stable, translatable error key, for example "error.vehicle.plate_taken". */
  code?: string;
  timestamp?: string;
  /** Field errors for validation failures: field name -> message. */
  errors?: Record<string, string>;
}
