import mongoose, { Document as MongooseDoc, Schema, Types } from 'mongoose';

export interface IShareLink extends MongooseDoc {
  tokenHash: string;
  tokenHint?: string; // e.g. first 6 chars for display in admin/owner list
  document: Types.ObjectId;
  createdBy: Types.ObjectId;
  expiresAt: Date;
  isRevoked: boolean;
  revokedAt?: Date | null;
  createdAt: Date;
  updatedAt: Date;
  isExpired(): boolean;
}

const ShareLinkSchema = new Schema<IShareLink>(
  {
    tokenHash: { type: String, required: true, unique: true, index: true },
    tokenHint: { type: String, default: '' },
    document: { type: Schema.Types.ObjectId, ref: 'Document', required: true, index: true },
    createdBy: { type: Schema.Types.ObjectId, ref: 'User', required: true },
    expiresAt: { type: Date, required: true, index: true },
    isRevoked: { type: Boolean, default: false },
    revokedAt: { type: Date, default: null },
  },
  {
    timestamps: true,
  }
);

ShareLinkSchema.methods.isExpired = function (): boolean {
  return this.isRevoked || new Date() > this.expiresAt;
};

export const ShareLink = mongoose.model<IShareLink>('ShareLink', ShareLinkSchema);
