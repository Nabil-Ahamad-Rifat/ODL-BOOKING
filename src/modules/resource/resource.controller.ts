import type { Request, Response } from 'express';
import { created, ok } from '../../shared/utils/apiResponse';
import { asyncHandler } from '../../shared/utils/asyncHandler';
import { createResource, listResources } from './resource.service';

export const getResources = asyncHandler(async (req: Request, res: Response) => {
  const resources = await listResources(req.auth!.organizationId);
  ok(res, resources.map((resource) => ({
    id: resource._id.toString(),
    name: resource.name,
    description: resource.description,
    capacity: resource.capacity,
    isActive: resource.isActive,
    createdAt: resource.createdAt,
    updatedAt: resource.updatedAt,
  })));
});

export const postResource = asyncHandler(async (req: Request, res: Response) => {
  const resource = await createResource(
    req.auth!.organizationId,
    req.body.name,
    req.body.description ?? '',
    req.body.capacity,
  );
  created(res, {
    id: resource._id.toString(),
    name: resource.name,
    description: resource.description,
    capacity: resource.capacity,
    isActive: resource.isActive,
    createdAt: resource.createdAt,
    updatedAt: resource.updatedAt,
  });
});
