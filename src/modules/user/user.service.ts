import UserModel, { type UserDocument } from './user.model';
import { ConflictError } from '../../shared/errors';
import type { Role } from '../../shared/constants/roles';
import mongoose from 'mongoose';

export async function createUser(
  organizationId: string,
  email: string,
  passwordHash: string,
  role: Role,
): Promise<UserDocument> {
  try {
    return await UserModel.create({
      organizationId: new mongoose.Types.ObjectId(organizationId),
      email: email.toLowerCase().trim(),
      passwordHash,
      role,
    });
  } catch (error: unknown) {
    if (
      typeof error === 'object' &&
      error !== null &&
      'code' in error &&
      (error as { code?: number }).code === 11000
    ) {
      throw new ConflictError('A user with this email already exists in the organization');
    }
    throw error;
  }
}

export async function listUsers(organizationId: string, activeOnly = true) {
  const filter = { organizationId } as const;
  return UserModel.find(activeOnly ? { ...filter, isActive: true } : filter)
    .select('email role isActive createdAt updatedAt')
    .sort({ createdAt: -1 });
}
