import { type Request, type Response } from 'express';
import { created, ok } from '../../shared/utils/apiResponse';
import { asyncHandler } from '../../shared/utils/asyncHandler';
import { loginUser, registerOrganizationWithAdmin } from './auth.service';

export const register = asyncHandler(async (req: Request, res: Response) => {
  const result = await registerOrganizationWithAdmin(req.body);
  if (!result) {
    throw new Error('Registration transaction failed');
  }

  created(res, {
    organization: {
      id: result.organization._id.toString(),
      name: result.organization.name,
      timezone: result.organization.timezone,
      bookingPolicy: result.organization.bookingPolicy,
    },
    admin: {
      id: result.user._id.toString(),
      email: result.user.email,
      role: result.user.role,
    },
  });
});

export const login = asyncHandler(async (req: Request, res: Response) => {
  const result = await loginUser(req.body);
  ok(res, result);
});
