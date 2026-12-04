export enum Severity {
  LOW = 'LOW',
  MEDIUM = 'MEDIUM',
  HIGH = 'HIGH',
}

/** Only a fleet manager changes it: OPEN -> IN_MAINTENANCE (order linked) -> RESOLVED. */
export enum IncidentStatus {
  OPEN = 'OPEN',
  IN_MAINTENANCE = 'IN_MAINTENANCE',
  RESOLVED = 'RESOLVED',
}

/** IncidentResource. date is an ISO-8601 UTC instant. */
export interface Incident {
  id: number;
  vehicleId: number;
  driverId: number;
  description: string;
  severity: Severity;
  date: string;
  status: IncidentStatus;
  /** Maintenance order the fleet manager linked to it; null while OPEN. */
  maintenanceOrderId: number | null;
}

/**
 * CreateIncidentResource.
 * Drivers are always recorded as themselves (the id comes from the JWT) and driverId is ignored;
 * fleet managers may send driverId to report on behalf of a driver.
 */
export interface CreateIncidentRequest {
  vehicleId: number;
  description: string;
  severity: Severity;
  date?: string | null;
  driverId?: number | null;
}
