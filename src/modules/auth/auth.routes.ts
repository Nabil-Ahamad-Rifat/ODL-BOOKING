import { Router } from 'express';
import { login, register } from './auth.controller';
import { validate } from '../../shared/middleware/validate';
import { loginSchema, registerSchema } from './auth.validation';

const router = Router();

router.post('/register', validate({ body: registerSchema }), register);
router.post('/login', validate({ body: loginSchema }), login);

export default router;
