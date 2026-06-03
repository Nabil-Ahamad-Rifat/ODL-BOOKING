import { z } from 'zod';
import { isoDateTime, objectId } from '../../shared/validation/common';

export const availabilityQuerySchema = z.object({
  resourceId: objectId,
  start: isoDateTime,
  end: isoDateTime,
  durationMinutes: z.coerce.number().int().positive().default(30),
});
