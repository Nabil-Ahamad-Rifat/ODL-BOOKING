import mongoose, { type Document } from 'mongoose';

export interface ResourceDocument extends Document {
  organizationId: mongoose.Types.ObjectId;
  name: string;
  description: string;
  capacity: number;
  isActive: boolean;
  createdAt: Date;
  updatedAt: Date;
}

const resourceSchema = new mongoose.Schema<ResourceDocument>(
  {
    organizationId: { type: mongoose.Schema.Types.ObjectId, required: true, ref: 'Organization' },
    name: { type: String, required: true, trim: true },
    description: { type: String, default: '' },
    capacity: { type: Number, default: 1, min: 1 },
    isActive: { type: Boolean, default: true },
  },
  { timestamps: true },
);

resourceSchema.index({ organizationId: 1, name: 1 }, { unique: true });

const ResourceModel = mongoose.model<ResourceDocument>('Resource', resourceSchema);
export default ResourceModel;
