import { Router } from 'express';
import { auth } from '../../shared/middleware/auth';
import { validate } from '../../shared/middleware/validate';
import { createBookingSchema, bookingIdParamSchema } from './booking.validation';
import { getBookings, postBooking, deleteBooking } from './booking.controller';

const router = Router();
router.use(auth);

router.get('/', getBookings);
router.post('/', validate({ body: createBookingSchema }), postBooking);
router.delete('/:bookingId', validate({ params: bookingIdParamSchema }), deleteBooking);

export default router;
