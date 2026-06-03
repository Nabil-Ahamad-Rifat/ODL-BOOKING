import ResourceModel, { type ResourceDocument } from './resource.model';

export async function createResource(
  organizationId: string,
  name: string,
  description: string,
  capacity: number,
): Promise<ResourceDocument> {
  return ResourceModel.create({
    organizationId,
    name,
    description,
    capacity,
  });
}

export async function listResources(organizationId: string) {
  return ResourceModel.find({ organizationId }).sort({ name: 1 });
}

export async function getResourceById(resourceId: string) {
  return ResourceModel.findById(resourceId);
}
