import type { Request, Response } from 'express';
import { ok } from '../../shared/utils/apiResponse';
import { asyncHandler } from '../../shared/utils/asyncHandler';
import { getAvailability } from './availability.service';

export const getAvailabilityForResource = asyncHandler(async (req: Request, res: Response) => {
  const result = await getAvailability(
    req.auth!.organizationId,
    req.query.resourceId as string,
    req.query.start as string,
    req.query.end as string,
    Number(req.query.durationMinutes),
  );
  ok(res, result);
});
