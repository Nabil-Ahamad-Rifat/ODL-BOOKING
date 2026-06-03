import type { Request, Response } from 'express';
import { created, ok } from '../../shared/utils/apiResponse';
import { asyncHandler } from '../../shared/utils/asyncHandler';
import { createBooking, cancelBooking, listBookings } from './booking.service';

export const getBookings = asyncHandler(async (req: Request, res: Response) => {
  const bookings = await listBookings(req.auth!.organizationId, req.auth!.userId, req.auth!.role, {
    resourceId: typeof req.query.resourceId === 'string' ? req.query.resourceId : undefined,
  } as { resourceId?: string | undefined });

  ok(
    res,
    bookings.map((booking) => ({
      id: booking._id.toString(),
      resourceId: booking.resourceId.toString(),
      userId: booking.userId.toString(),
      title: booking.title,
      startUtc: booking.startUtc,
      endUtc: booking.endUtc,
      status: booking.status,
      createdAt: booking.createdAt,
      updatedAt: booking.updatedAt,
    })),
  );
});

export const postBooking = asyncHandler(async (req: Request, res: Response) => {
  const booking = await createBooking(req.auth!.organizationId, req.auth!.userId, req.body);
  if (!booking) {
    throw new Error('Booking creation failed');
  }

  created(res, {
    id: booking._id.toString(),
    resourceId: booking.resourceId.toString(),
    userId: booking.userId.toString(),
    title: booking.title,
    startUtc: booking.startUtc,
    endUtc: booking.endUtc,
    status: booking.status,
    createdAt: booking.createdAt,
    updatedAt: booking.updatedAt,
  });
});

export const deleteBooking = asyncHandler(async (req: Request, res: Response) => {
  const booking = await cancelBooking(
    req.auth!.organizationId,
    req.auth!.userId,
    req.params.bookingId as string,
    req.auth!.role,
  );
  ok(res, {
    id: booking._id.toString(),
    status: booking.status,
    cancelledAt: booking.updatedAt,
  });
});
