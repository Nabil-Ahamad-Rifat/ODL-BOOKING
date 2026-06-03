import mongoose, { type Document } from 'mongoose';

export type BookingStatus = 'ACTIVE' | 'CANCELLED';

export interface BookingDocument extends Document {
  organizationId: mongoose.Types.ObjectId;
  resourceId: mongoose.Types.ObjectId;
  userId: mongoose.Types.ObjectId;
  title: string;
  startUtc: Date;
  endUtc: Date;
  status: BookingStatus;
  createdAt: Date;
  updatedAt: Date;
}

const bookingSchema = new mongoose.Schema<BookingDocument>(
  {
    organizationId: { type: mongoose.Schema.Types.ObjectId, required: true, ref: 'Organization' },
    resourceId: { type: mongoose.Schema.Types.ObjectId, required: true, ref: 'Resource' },
    userId: { type: mongoose.Schema.Types.ObjectId, required: true, ref: 'User' },
    title: { type: String, required: true, trim: true },
    startUtc: { type: Date, required: true },
    endUtc: { type: Date, required: true },
    status: { type: String, required: true, enum: ['ACTIVE', 'CANCELLED'], default: 'ACTIVE' },
  },
  { timestamps: true },
);

bookingSchema.index({ organizationId: 1, resourceId: 1, startUtc: 1, endUtc: 1 });

const BookingModel = mongoose.model<BookingDocument>('Booking', bookingSchema);
export default BookingModel;
