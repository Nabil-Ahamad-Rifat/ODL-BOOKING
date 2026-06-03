import OrganizationModel, { type BookingPolicy, type OrganizationDocument } from './organization.model';
import { NotFoundError } from '../../shared/errors';

export async function findOrganizationById(organizationId: string): Promise<OrganizationDocument> {
  return OrganizationModel.findById(organizationId).orFail(() => new NotFoundError('Organization not found'));
}

export async function updateOrganization(
  organizationId: string,
  update: Partial<{ name: string; timezone: string; isActive: boolean; bookingPolicy: BookingPolicy }>,
) {
  const organization = await OrganizationModel.findById(organizationId).orFail(() => new NotFoundError('Organization not found'));
  Object.assign(organization, update);
  return organization.save();
}

export async function findOrganizationByName(name: string): Promise<OrganizationDocument | null> {
  return OrganizationModel.findOne({ name });
}
