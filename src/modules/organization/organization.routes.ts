import { Router } from 'express';
import { auth } from '../../shared/middleware/auth';
import { authorize } from '../../shared/middleware/authorize';
import { validate } from '../../shared/middleware/validate';
import { getOrganization, patchOrganization } from './organization.controller';
import { updateOrganizationSchema } from './organization.validation';
import { Roles } from '../../shared/constants/roles';

const router = Router();

router.use(auth);
router.get('/me', getOrganization);
router.patch('/me', authorize(Roles.ORG_ADMIN), validate({ body: updateOrganizationSchema }), patchOrganization);

export default router;
