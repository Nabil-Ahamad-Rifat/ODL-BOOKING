import { z } from 'zod';
import { DateTime } from 'luxon';
import { isValidZone } from '../utils/time';

export const objectId = z.string().regex(/^[0-9a-fA-F]{24}$/, 'Invalid ObjectId');
export const ianaZone = z.string().refine(isValidZone, 'Invalid IANA timezone');
export const hhmm = z.string().regex(/^([01]\d|2[0-3]):([0-5]\d)$/, 'Invalid HH:mm time');
export const isoDateTime = z.string().refine((value) => DateTime.fromISO(value).isValid, 'Invalid ISO date-time');
export const nonEmptyString = z.string().trim().min(1, 'Required');
