import type { Request, Response } from 'express';
import { created, ok } from '../../shared/utils/apiResponse';
import { asyncHandler } from '../../shared/utils/asyncHandler';
import { createUser, listUsers } from './user.service';
import { hashPassword } from '../../shared/utils/password';

export const getUsers = asyncHandler(async (req: Request, res: Response) => {
  const activeOnly = req.query.activeOnly === 'false' ? false : true;
  const users = await listUsers(req.auth!.organizationId, activeOnly);
  ok(res, users.map((user) => ({
    id: user._id.toString(),
    email: user.email,
    role: user.role,
    isActive: user.isActive,
    createdAt: user.createdAt,
    updatedAt: user.updatedAt,
  })));
});

export const postUser = asyncHandler(async (req: Request, res: Response) => {
  const passwordHash = await hashPassword(req.body.password);
  const user = await createUser(req.auth!.organizationId, req.body.email, passwordHash, req.body.role);
  created(res, {
    id: user._id.toString(),
    email: user.email,
    role: user.role,
    isActive: user.isActive,
    createdAt: user.createdAt,
    updatedAt: user.updatedAt,
  });
});
