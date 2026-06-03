import { Router } from 'express';
import authRouter from '../modules/auth/auth.routes';
import organizationRouter from '../modules/organization/organization.routes';
import userRouter from '../modules/user/user.routes';
import resourceRouter from '../modules/resource/resource.routes';
import bookingRouter from '../modules/booking/booking.routes';
import availabilityRouter from '../modules/availability/availability.routes';

/**
 * Aggregates all module routers under /api/v1. Feature routers are mounted here
 * as they are built (auth, organization, user, resource, booking, availability).
 */
const router = Router();

router.get('/health', (_req, res) => {
  res.json({ success: true, data: { status: 'ok' } });
});

router.use('/auth', authRouter);
router.use('/organizations', organizationRouter);
router.use('/users', userRouter);
router.use('/resources', resourceRouter);
router.use('/bookings', bookingRouter);
router.use('/availability', availabilityRouter);

export default router;
