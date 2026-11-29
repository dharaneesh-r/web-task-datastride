import mongoose, { Document as MongooseDoc, Schema } from 'mongoose';
import bcrypt from 'bcryptjs';

export type UserRole = 'Admin' | 'Editor' | 'Viewer';

export interface IUser extends MongooseDoc {
  name: string;
  email: string;
  passwordHash: string;
  role: UserRole;
  createdAt: Date;
  updatedAt: Date;
  comparePassword(candidate: string): Promise<boolean>;
}

const UserSchema = new Schema<IUser>(
  {
    name: { type: String, required: true, trim: true },
    email: { type: String, required: true, unique: true, lowercase: true, trim: true },
    passwordHash: { type: String, required: true },
    role: {
      type: String,
      required: true,
      enum: ['Admin', 'Editor', 'Viewer'],
      default: 'Viewer',
    },
  },
  {
    timestamps: true,
  }
);

// Method to verify password supporting both ESM and CommonJS
UserSchema.methods.comparePassword = async function (candidate: string): Promise<boolean> {
  const compareFn = (bcrypt as any).compare || (bcrypt as any).default?.compare;
  if (typeof compareFn !== 'function') {
    throw new Error('bcrypt compare function is not available');
  }
  return compareFn(candidate, this.passwordHash);
};

export const User = mongoose.model<IUser>('User', UserSchema);
