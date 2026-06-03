import mongoose, { type Document } from 'mongoose';

export interface SlotLockDocument extends Document {
  organizationId: mongoose.Types.ObjectId;
  resourceId: mongoose.Types.ObjectId;
  intervalStartUtc: Date;
  intervalEndUtc: Date;
  createdAt: Date;
  updatedAt: Date;
}

const slotLockSchema = new mongoose.Schema<SlotLockDocument>(
  {
    organizationId: { type: mongoose.Schema.Types.ObjectId, required: true, ref: 'Organization' },
    resourceId: { type: mongoose.Schema.Types.ObjectId, required: true, ref: 'Resource' },
    intervalStartUtc: { type: Date, required: true },
    intervalEndUtc: { type: Date, required: true },
  },
  { timestamps: true },
);

slotLockSchema.index({ resourceId: 1, intervalStartUtc: 1 }, { unique: true });
slotLockSchema.index({ organizationId: 1, resourceId: 1, intervalStartUtc: 1 });

const SlotLockModel = mongoose.model<SlotLockDocument>('SlotLock', slotLockSchema);
export default SlotLockModel;
