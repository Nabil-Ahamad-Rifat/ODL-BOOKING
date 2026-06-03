import { Router } from 'express';
import { auth } from '../../shared/middleware/auth';
import { authorize } from '../../shared/middleware/authorize';
import { validate } from '../../shared/middleware/validate';
import { createResourceSchema } from './resource.validation';
import { getResources, postResource } from './resource.controller';
import { Roles } from '../../shared/constants/roles';

const router = Router();
router.use(auth);

router.get('/', getResources);
router.post('/', authorize(Roles.ORG_ADMIN), validate({ body: createResourceSchema }), postResource);

export default router;
