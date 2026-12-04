export enum CheckStatus {
  OK = 'OK',
  FAIL = 'FAIL',
}

/** InspectionItemResource */
export interface InspectionItem {
  name: string;
  status: CheckStatus;
}

/** InspectionResource. date is an ISO-8601 UTC instant. */
export interface Inspection {
  id: number;
  vehicleId: number;
  inspectorId: number;
  date: string;
  items: InspectionItem[];
  observations: string | null;
  hasFailures: boolean;
}

/**
 * CreateInspectionResource. At least one item is required and item names must be unique.
 * Drivers are always recorded as the inspector (the id comes from the JWT) and inspectorId is ignored;
 * fleet managers may send inspectorId to register on behalf of another user.
 */
export interface CreateInspectionRequest {
  vehicleId: number;
  date?: string | null;
  items: InspectionItem[];
  observations?: string | null;
  inspectorId?: number | null;
}
