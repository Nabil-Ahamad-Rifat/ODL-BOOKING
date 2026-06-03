import type { Request, Response } from 'express';
import { ok } from '../../shared/utils/apiResponse';
import { asyncHandler } from '../../shared/utils/asyncHandler';
import { findOrganizationById, updateOrganization } from './organization.service';

export const getOrganization = asyncHandler(async (req: Request, res: Response) => {
  const organization = await findOrganizationById(req.auth!.organizationId);
  ok(res, {
    id: organization._id.toString(),
    name: organization.name,
    timezone: organization.timezone,
    isActive: organization.isActive,
    bookingPolicy: organization.bookingPolicy,
  });
});

export const patchOrganization = asyncHandler(async (req: Request, res: Response) => {
  const organization = await updateOrganization(req.auth!.organizationId, req.body);
  ok(res, {
    id: organization._id.toString(),
    name: organization.name,
    timezone: organization.timezone,
    isActive: organization.isActive,
    bookingPolicy: organization.bookingPolicy,
  });
});
