import type { Role } from '../constants/roles';

export interface AuthPayload {
  userId: string;
  organizationId: string;
  role: Role;
}
