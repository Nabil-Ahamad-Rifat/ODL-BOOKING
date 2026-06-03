import { Router } from 'express';
import { auth } from '../../shared/middleware/auth';
import { authorize } from '../../shared/middleware/authorize';
import { validate } from '../../shared/middleware/validate';
import { createUserSchema, listUsersQuerySchema } from './user.validation';
import { getUsers, postUser } from './user.controller';
import { Roles } from '../../shared/constants/roles';

const router = Router();
router.use(auth);

router.get('/', authorize(Roles.ORG_ADMIN), validate({ query: listUsersQuerySchema }), getUsers);
router.post('/', authorize(Roles.ORG_ADMIN), validate({ body: createUserSchema }), postUser);

export default router;
