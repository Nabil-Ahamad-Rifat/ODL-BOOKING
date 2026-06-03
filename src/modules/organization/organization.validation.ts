import { z } from 'zod';
import { hhmm, ianaZone, nonEmptyString } from '../../shared/validation/common';

export const updateOrganizationSchema = z.object({
  name: nonEmptyString.optional(),
  timezone: ianaZone.optional(),
  isActive: z.boolean().optional(),
  bookingPolicy: z
    .object({
      workingHours: z.object({
        start: hhmm,
        end: hhmm,
      }),
      workingDays: z.array(z.number().int().min(1).max(7)).nonempty(),
      slotIntervalMinutes: z.coerce.number().int().positive(),
      minBookingMinutes: z.coerce.number().int().positive(),
      maxBookingMinutes: z.coerce.number().int().positive(),
      maxAdvanceDays: z.coerce.number().int().nonnegative(),
    })
    .partial()
    .optional(),
});
