import { Role } from './user.model';

/** SignInResource */
export interface SignInRequest {
  email: string;
  password: string;
}

/**
 * SignUpResource.
 * A DRIVER needs licenseNumber; a FLEET_MANAGER needs employeeCode. Password: at least 6 characters.
 */
export interface SignUpRequest {
  email: string;
  password: string;
  name: string;
  role: Role;
  licenseNumber?: string | null;
  employeeCode?: string | null;
}

/** AuthenticatedUserResource: the user profile plus the JWT (claims: sub, role, userId, name). */
export interface AuthenticatedUser {
  id: number;
  email: string;
  name: string;
  role: Role;
  licenseNumber: string | null;
  employeeCode: string | null;
  token: string;
}
