import { z } from 'zod';
import { hhmm, ianaZone, nonEmptyString } from '../../shared/validation/common';
import { Role } from '../../shared/constants/roles';

const bookingPolicySchema = z.object({
  workingHours: z.object({
    start: hhmm,
    end: hhmm,
  }),
  workingDays: z.array(z.number().int().min(1).max(7)).nonempty(),
  slotIntervalMinutes: z.coerce.number().int().positive().default(30),
  minBookingMinutes: z.coerce.number().int().positive().default(15),
  maxBookingMinutes: z.coerce.number().int().positive().default(240),
  maxAdvanceDays: z.coerce.number().int().nonnegative().default(30),
});

export const registerSchema = z.object({
  organization: z.object({
    name: nonEmptyString,
    timezone: ianaZone,
    bookingPolicy: bookingPolicySchema.optional(),
  }),
  admin: z.object({
    email: z.string().email(),
    password: z.string().min(8),
    role: z.literal(Role.ORG_ADMIN),
  }),
});

export const loginSchema = z.object({
  organizationName: nonEmptyString,
  email: z.string().email(),
  password: z.string().min(1),
});
