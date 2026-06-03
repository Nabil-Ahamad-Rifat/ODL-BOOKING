import mongoose from 'mongoose';
import { Roles } from '../../shared/constants/roles';
import { comparePassword, hashPassword } from '../../shared/utils/password';
import { signJwt } from '../../shared/utils/jwt';
import { NotFoundError, UnauthorizedError } from '../../shared/errors';
import OrganizationModel from '../organization/organization.model';
import UserModel from '../user/user.model';

export interface RegisterPayload {
  organization: {
    name: string;
    timezone: string;
    bookingPolicy?: {
      workingHours: { start: string; end: string };
      workingDays: number[];
      slotIntervalMinutes: number;
      minBookingMinutes: number;
      maxBookingMinutes: number;
      maxAdvanceDays: number;
    };
  };
  admin: {
    email: string;
    password: string;
    role: typeof Roles.ORG_ADMIN;
  };
}

export interface LoginPayload {
  organizationName: string;
  email: string;
  password: string;
}

export async function registerOrganizationWithAdmin(payload: RegisterPayload) {
  const session = await mongoose.startSession();

  try {
    return await session.withTransaction(async () => {
      const [organization] = await OrganizationModel.create(
        [
          {
            name: payload.organization.name,
            timezone: payload.organization.timezone,
            bookingPolicy: payload.organization.bookingPolicy,
          },
        ],
        { session },
      );
      if (!organization) {
        throw new Error('Organization creation failed');
      }

      const passwordHash = await hashPassword(payload.admin.password);
      const [user] = await UserModel.create(
        [
          {
            organizationId: organization._id,
            email: payload.admin.email.toLowerCase().trim(),
            passwordHash,
            role: Roles.ORG_ADMIN,
          },
        ],
        { session },
      );
      if (!user) {
        throw new Error('Admin user creation failed');
      }

      return { organization, user };
    });
  } finally {
    session.endSession();
  }
}

export async function loginUser(payload: LoginPayload) {
  const organization = await OrganizationModel.findOne({
    name: payload.organizationName,
    isActive: true,
  }).orFail(() => new NotFoundError('Organization not found'));

  const user = await UserModel.findOne({
    organizationId: organization._id,
    email: payload.email.toLowerCase().trim(),
    isActive: true,
  })
    .select('+passwordHash')
    .orFail(() => new UnauthorizedError('Invalid credentials'));

  const passwordMatches = await comparePassword(payload.password, user.passwordHash);
  if (!passwordMatches) {
    throw new UnauthorizedError('Invalid credentials');
  }

  return {
    token: signJwt({
      userId: user._id.toString(),
      organizationId: organization._id.toString(),
      role: user.role,
    }),
    user: {
      id: user._id.toString(),
      email: user.email,
      role: user.role,
      organizationId: user.organizationId.toString(),
    },
  };
}
