export enum VehicleStatus {
  AVAILABLE = 'AVAILABLE',
  IN_MAINTENANCE = 'IN_MAINTENANCE',
  OUT_OF_SERVICE = 'OUT_OF_SERVICE',
}

/** VehicleResource */
export interface Vehicle {
  id: number;
  plate: string;
  brand: string;
  model: string;
  year: number;
  odometer: number;
  status: VehicleStatus;
}

/** CreateVehicleResource. When status is omitted the backend uses AVAILABLE. */
export interface CreateVehicleRequest {
  plate: string;
  brand: string;
  model: string;
  year: number;
  odometer: number;
  status?: VehicleStatus | null;
}

/** UpdateVehicleResource. The status is changed with changeStatus(). Omit odometer to keep it. */
export interface UpdateVehicleRequest {
  plate: string;
  brand: string;
  model: string;
  year: number;
  odometer?: number | null;
}

/** ChangeVehicleStatusResource */
export interface ChangeVehicleStatusRequest {
  status: VehicleStatus;
}
