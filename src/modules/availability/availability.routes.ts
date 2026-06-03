import { Router } from 'express';
import { auth } from '../../shared/middleware/auth';
import { validate } from '../../shared/middleware/validate';
import { availabilityQuerySchema } from './availability.validation';
import { getAvailabilityForResource } from './availability.controller';

const router = Router();
router.use(auth);
router.get('/', validate({ query: availabilityQuerySchema }), getAvailabilityForResource);

export default router;
