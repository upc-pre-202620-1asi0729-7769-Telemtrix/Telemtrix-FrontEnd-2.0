export enum MaintenanceType {
  PREVENTIVE = 'PREVENTIVE',
  CORRECTIVE = 'CORRECTIVE',
}

export enum MaintenanceStatus {
  PENDING = 'PENDING',
  IN_PROGRESS = 'IN_PROGRESS',
  COMPLETED = 'COMPLETED',
}

/** MaintenanceOrderResource. scheduledDate is an ISO-8601 UTC instant. */
export interface MaintenanceOrder {
  id: number;
  vehicleId: number;
  type: MaintenanceType;
  description: string;
  scheduledDate: string;
  cost: number;
  status: MaintenanceStatus;
}

/** ScheduleMaintenanceOrderResource. Orders always start as PENDING. */
export interface ScheduleMaintenanceOrderRequest {
  vehicleId: number;
  type: MaintenanceType;
  description: string;
  scheduledDate: string;
  cost: number;
}

/**
 * UpdateMaintenanceOrderStatusResource.
 * Valid transitions: PENDING -> IN_PROGRESS, IN_PROGRESS -> COMPLETED, IN_PROGRESS -> PENDING.
 */
export interface UpdateMaintenanceOrderStatusRequest {
  status: MaintenanceStatus;
}
