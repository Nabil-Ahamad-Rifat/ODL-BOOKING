export const Role = {
  ORG_ADMIN: 'ORG_ADMIN' as const,
  EMPLOYEE: 'EMPLOYEE' as const,
} as const;

export const Roles = Role;

export type Role = (typeof Role)[keyof typeof Role];

export const ROLE_VALUES = Object.values(Role) as Role[];
