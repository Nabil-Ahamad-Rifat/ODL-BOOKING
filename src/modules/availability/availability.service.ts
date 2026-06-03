import { NotFoundError } from '../../shared/errors';
import OrganizationModel from '../organization/organization.model';
import ResourceModel from '../resource/resource.model';
import BookingModel from '../booking/booking.model';
import { computeAvailability } from './availability.engine';

export async function getAvailability(
  organizationId: string,
  resourceId: string,
  start: string,
  end: string,
  durationMinutes: number,
) {
  const organization = await OrganizationModel.findById(organizationId).orFail(() => new NotFoundError('Organization not found'));
  const resource = await ResourceModel.findOne({ _id: resourceId, organizationId }).orFail(
    () => new NotFoundError('Resource not found'),
  );

  const windowStart = new Date(start);
  const windowEnd = new Date(end);
  if (Number.isNaN(windowStart.getTime()) || Number.isNaN(windowEnd.getTime())) {
    throw new NotFoundError('Invalid availability range');
  }

  const bookings = await BookingModel.find({
    organizationId,
    resourceId,
    status: 'ACTIVE',
    startUtc: { $lt: windowEnd },
    endUtc: { $gt: windowStart },
  });

  const slots = computeAvailability({
    timezone: organization.timezone,
    policy: organization.bookingPolicy,
    windowStart,
    windowEnd,
    durationMinutes,
    existingBookings: bookings.map((booking) => ({ startUtc: booking.startUtc, endUtc: booking.endUtc })),
  });

  return {
    resource: {
      id: resource._id.toString(),
      name: resource.name,
      description: resource.description,
      capacity: resource.capacity,
    },
    timezone: organization.timezone,
    slots,
  };
}
