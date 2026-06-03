import { z } from 'zod';
import { nonEmptyString, objectId, isoDateTime } from '../../shared/validation/common';

export const createBookingSchema = z.object({
  resourceId: objectId,
  title: nonEmptyString,
  start: isoDateTime,
  end: isoDateTime,
});

export const bookingIdParamSchema = z.object({
  bookingId: objectId,
});
