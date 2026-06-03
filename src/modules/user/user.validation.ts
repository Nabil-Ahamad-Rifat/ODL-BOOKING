import { z } from 'zod';
import { Roles } from '../../shared/constants/roles';

export const createUserSchema = z.object({
  email: z.string().email(),
  password: z.string().min(8),
  role: z.nativeEnum(Roles),
});

export const listUsersQuerySchema = z.object({
  activeOnly: z
    .string()
    .optional()
    .transform((value) => value !== undefined && value.toLowerCase() !== 'false'),
});
