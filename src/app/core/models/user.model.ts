export enum Role {
  DRIVER = 'DRIVER',
  FLEET_MANAGER = 'FLEET_MANAGER',
}

/** UserResource. It never contains the password. */
export interface User {
  id: number;
  email: string;
  name: string;
  role: Role;
  /** Drivers only. */
  licenseNumber: string | null;
  /** Fleet managers only. */
  employeeCode: string | null;
}
