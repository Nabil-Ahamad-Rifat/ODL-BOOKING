import { z } from 'zod';
import { nonEmptyString } from '../../shared/validation/common';

export const createResourceSchema = z.object({
  name: nonEmptyString,
  description: z.string().optional(),
  capacity: z.coerce.number().int().min(1).default(1),
});
