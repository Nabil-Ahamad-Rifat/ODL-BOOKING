import mongoose, { type Document } from 'mongoose';
import { Roles } from '../../shared/constants/roles';

export interface UserDocument extends Document {
  organizationId: mongoose.Types.ObjectId;
  email: string;
  passwordHash: string;
  role: typeof Roles[keyof typeof Roles];
  isActive: boolean;
  createdAt: Date;
  updatedAt: Date;
}

const userSchema = new mongoose.Schema<UserDocument>(
  {
    organizationId: { type: mongoose.Schema.Types.ObjectId, required: true, ref: 'Organization' },
    email: { type: String, required: true, lowercase: true, trim: true },
    passwordHash: { type: String, required: true, select: false },
    role: { type: String, required: true, enum: Object.values(Roles) },
    isActive: { type: Boolean, default: true },
  },
  { timestamps: true },
);

userSchema.index({ organizationId: 1, email: 1 }, { unique: true });

const UserModel = mongoose.model<UserDocument>('User', userSchema);
export default UserModel;
