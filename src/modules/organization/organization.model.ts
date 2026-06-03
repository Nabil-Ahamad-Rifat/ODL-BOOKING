import mongoose, { type Document } from 'mongoose';
import { DateTime } from 'luxon';

export interface BookingPolicy {
  workingHours: {
    start: string;
    end: string;
  };
  workingDays: number[];
  slotIntervalMinutes: number;
  minBookingMinutes: number;
  maxBookingMinutes: number;
  maxAdvanceDays: number;
}

export interface OrganizationDocument extends Document {
  name: string;
  timezone: string;
  isActive: boolean;
  bookingPolicy: BookingPolicy;
  createdAt: Date;
  updatedAt: Date;
}

const bookingPolicySchema = new mongoose.Schema<BookingPolicy>(
  {
    workingHours: {
      start: { type: String, required: true },
      end: { type: String, required: true },
    },
    workingDays: { type: [Number], required: true },
    slotIntervalMinutes: { type: Number, default: 30, required: true },
    minBookingMinutes: { type: Number, default: 15, required: true },
    maxBookingMinutes: { type: Number, default: 240, required: true },
    maxAdvanceDays: { type: Number, default: 30, required: true },
  },
  { _id: false },
);

const organizationSchema = new mongoose.Schema<OrganizationDocument>(
  {
    name: { type: String, required: true, unique: true, trim: true },
    timezone: { type: String, required: true, trim: true },
    isActive: { type: Boolean, default: true },
    bookingPolicy: {
      type: bookingPolicySchema,
      default: {
        workingHours: { start: '09:00', end: '17:00' },
        workingDays: [1, 2, 3, 4, 5],
        slotIntervalMinutes: 30,
        minBookingMinutes: 15,
        maxBookingMinutes: 240,
        maxAdvanceDays: 30,
      },
    },
  },
  { timestamps: true },
);

organizationSchema.pre('save', function (next) {
  if (!DateTime.now().setZone(this.timezone).isValid) {
    return next(new Error(`Invalid timezone: ${this.timezone}`));
  }
  next();
});

const OrganizationModel = mongoose.model<OrganizationDocument>('Organization', organizationSchema);
export default OrganizationModel;
