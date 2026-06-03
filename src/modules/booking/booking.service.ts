import mongoose from 'mongoose';
import { DateTime } from 'luxon';
import { BadRequestError, ConflictError, ForbiddenError, NotFoundError } from '../../shared/errors';
import { isValidZone, parseDateTime } from '../../shared/utils/time';
import BookingModel from './booking.model';
import SlotLockModel from './slotLock.model';
import OrganizationModel from '../organization/organization.model';
import ResourceModel from '../resource/resource.model';

function generateSlotIntervals(startUtc: Date, endUtc: Date, slotIntervalMinutes: number) {
  const slots: Array<{ intervalStartUtc: Date; intervalEndUtc: Date }> = [];
  let current = DateTime.fromJSDate(startUtc, { zone: 'utc' });
  const end = DateTime.fromJSDate(endUtc, { zone: 'utc' });
  while (current < end) {
    const next = current.plus({ minutes: slotIntervalMinutes });
    if (next > end) {
      break;
    }
    slots.push({ intervalStartUtc: current.toJSDate(), intervalEndUtc: next.toJSDate() });
    current = next;
  }
  return slots;
}

function assertTimezoneValid(timezone: string): void {
  if (!isValidZone(timezone)) {
    throw new BadRequestError(`Invalid organization timezone: ${timezone}`);
  }
}

export async function createBooking(
  organizationId: string,
  userId: string,
  payload: { resourceId: string; title: string; start: string; end: string },
) {
  const organization = await OrganizationModel.findById(organizationId).orFail(() => new NotFoundError('Organization not found'));
  const resource = await ResourceModel.findById(payload.resourceId).orFail(() => new NotFoundError('Resource not found'));

  if (resource.organizationId.toString() !== organizationId) {
    throw new NotFoundError('Resource not found in the current organization');
  }

  assertTimezoneValid(organization.timezone);

  const startLocal = parseDateTime(payload.start, organization.timezone);
  const endLocal = parseDateTime(payload.end, organization.timezone);
  if (!startLocal.isValid || !endLocal.isValid) {
    throw new BadRequestError('Invalid booking date');
  }

  if (endLocal <= startLocal) {
    throw new BadRequestError('Booking end must be after the start');
  }

  if (!startLocal.hasSame(endLocal, 'day')) {
    throw new BadRequestError('Bookings must start and end on the same day');
  }

  const { bookingPolicy } = organization;
  const weekday = startLocal.weekday;
  if (!bookingPolicy.workingDays.includes(weekday)) {
    throw new BadRequestError('Booking day is outside of organization working days');
  }

  const workStart = parseDateTime(`${startLocal.toISODate()}T${bookingPolicy.workingHours.start}`, organization.timezone);
  const workEnd = parseDateTime(`${startLocal.toISODate()}T${bookingPolicy.workingHours.end}`, organization.timezone);
  if (startLocal < workStart || endLocal > workEnd) {
    throw new BadRequestError('Booking must fall within organization working hours');
  }

  const durationMinutes = Math.round(endLocal.diff(startLocal, 'minutes').minutes);
  if (durationMinutes < bookingPolicy.minBookingMinutes) {
    throw new BadRequestError(`Booking must be at least ${bookingPolicy.minBookingMinutes} minutes`);
  }
  if (durationMinutes > bookingPolicy.maxBookingMinutes) {
    throw new BadRequestError(`Booking must be at most ${bookingPolicy.maxBookingMinutes} minutes`);
  }

  const normalizeMinutes = (dateTime: DateTime) =>
    Math.round(dateTime.diff(workStart, 'minutes').minutes);
  const startOffset = normalizeMinutes(startLocal);
  const endOffset = normalizeMinutes(endLocal);
  if (startOffset % bookingPolicy.slotIntervalMinutes !== 0 || endOffset % bookingPolicy.slotIntervalMinutes !== 0) {
    throw new BadRequestError(`Booking start and end must align to ${bookingPolicy.slotIntervalMinutes}-minute slots`);
  }

  const maximumLocal = DateTime.now().setZone(organization.timezone).plus({ days: bookingPolicy.maxAdvanceDays });
  if (startLocal > maximumLocal) {
    throw new BadRequestError(`Bookings cannot be made more than ${bookingPolicy.maxAdvanceDays} days in advance`);
  }

  const startUtc = startLocal.toUTC().toJSDate();
  const endUtc = endLocal.toUTC().toJSDate();

  const session = await mongoose.startSession();
  try {
    const booking = await session.withTransaction(async () => {
      const conflict = await BookingModel.findOne({
        organizationId,
        resourceId: payload.resourceId,
        status: 'ACTIVE',
        startUtc: { $lt: endUtc },
        endUtc: { $gt: startUtc },
      }).session(session);

      if (conflict) {
        throw new ConflictError('Booking conflicts with an existing reservation');
      }

      const slots = generateSlotIntervals(startUtc, endUtc, bookingPolicy.slotIntervalMinutes);
      if (slots.length === 0) {
        throw new BadRequestError('Booking duration does not span a valid slot interval');
      }

      await SlotLockModel.insertMany(
        slots.map((slot) => ({
          organizationId,
          resourceId: payload.resourceId,
          intervalStartUtc: slot.intervalStartUtc,
          intervalEndUtc: slot.intervalEndUtc,
        })),
        { session },
      );

      const [booking] = await BookingModel.create(
        [
          {
            organizationId,
            resourceId: payload.resourceId,
            userId,
            title: payload.title,
            startUtc,
            endUtc,
            status: 'ACTIVE',
          },
        ],
        { session },
      );

      if (!booking) {
        throw new Error('Failed to create booking');
      }

      return booking;
    });

    if (!booking) {
      throw new Error('Booking transaction did not return a booking');
    }

    return booking;
  } finally {
    session.endSession();
  }
}

export async function cancelBooking(organizationId: string, currentUserId: string, bookingId: string, currentUserRole: string) {
  const session = await mongoose.startSession();
  try {
    const booking = await session.withTransaction(async () => {
      const bookingDoc = await BookingModel.findOne({ _id: bookingId, organizationId }).session(session).orFail(
        () => new NotFoundError('Booking not found'),
      );

      if (bookingDoc.status !== 'ACTIVE') {
        throw new BadRequestError('Booking is already cancelled');
      }

      if (bookingDoc.userId.toString() !== currentUserId && currentUserRole !== 'ORG_ADMIN') {
        throw new ForbiddenError('You are not allowed to cancel this booking');
      }

      bookingDoc.status = 'CANCELLED';
      await bookingDoc.save({ session });

      await SlotLockModel.deleteMany(
        {
          resourceId: bookingDoc.resourceId,
          intervalStartUtc: { $gte: bookingDoc.startUtc, $lt: bookingDoc.endUtc },
        },
        { session },
      );

      return bookingDoc;
    });

    if (!booking) {
      throw new Error('Cancellation transaction failed');
    }

    return booking;
  } finally {
    session.endSession();
  }
}

export async function listBookings(
  organizationId: string,
  requesterId: string,
  requesterRole: string,
  filters: { resourceId?: string | undefined },
) {
  const query: Record<string, unknown> = { organizationId };
  if (filters.resourceId) {
    query.resourceId = filters.resourceId;
  }

  if (requesterRole !== 'ORG_ADMIN') {
    query.userId = requesterId;
  }

  return BookingModel.find(query).sort({ startUtc: -1 });
}
