import mongoose, { Document as MongooseDoc, Schema, Types } from 'mongoose';

export type AllowedFileType = 'PDF' | 'CSV' | 'TXT';
export type SharePermission = 'view' | 'edit';

export interface IDocumentVersion {
  versionNumber: number;
  storagePath: string;
  filename: string;
  mimeType: string;
  size: number;
  uploadedBy: Types.ObjectId;
  uploadedAt: Date;
}

export interface IDirectShare {
  user: Types.ObjectId;
  permission: SharePermission;
  sharedBy: Types.ObjectId;
  sharedAt: Date;
}

export interface IGroupShare {
  group: Types.ObjectId;
  permission: SharePermission;
  sharedBy: Types.ObjectId;
  sharedAt: Date;
}

export interface IDocumentItem extends MongooseDoc {
  filename: string;
  fileType: AllowedFileType;
  mimeType: string;
  size: number;
  owner: Types.ObjectId;
  storagePath: string;
  currentVersion: number;
  versions: IDocumentVersion[];
  directShares: IDirectShare[];
  groupShares: IGroupShare[];
  isDeleted: boolean;
  deletedAt?: Date | null;
  deletedBy?: Types.ObjectId | null;
  purgeAfter?: Date | null;
  lockVersion: number;
  createdAt: Date;
  updatedAt: Date;
}

const DocumentVersionSchema = new Schema<IDocumentVersion>(
  {
    versionNumber: { type: Number, required: true },
    storagePath: { type: String, required: true },
    filename: { type: String, required: true },
    mimeType: { type: String, required: true },
    size: { type: Number, required: true },
    uploadedBy: { type: Schema.Types.ObjectId, ref: 'User', required: true },
    uploadedAt: { type: Date, default: Date.now },
  },
  { _id: true }
);

const DirectShareSchema = new Schema<IDirectShare>(
  {
    user: { type: Schema.Types.ObjectId, ref: 'User', required: true },
    permission: { type: String, enum: ['view', 'edit'], required: true },
    sharedBy: { type: Schema.Types.ObjectId, ref: 'User', required: true },
    sharedAt: { type: Date, default: Date.now },
  },
  { _id: false }
);

const GroupShareSchema = new Schema<IGroupShare>(
  {
    group: { type: Schema.Types.ObjectId, ref: 'Group', required: true },
    permission: { type: String, enum: ['view', 'edit'], required: true },
    sharedBy: { type: Schema.Types.ObjectId, ref: 'User', required: true },
    sharedAt: { type: Date, default: Date.now },
  },
  { _id: false }
);

const DocumentSchema = new Schema<IDocumentItem>(
  {
    filename: { type: String, required: true, trim: true },
    fileType: { type: String, enum: ['PDF', 'CSV', 'TXT'], required: true },
    mimeType: { type: String, required: true },
    size: { type: Number, required: true },
    owner: { type: Schema.Types.ObjectId, ref: 'User', required: true, index: true },
    storagePath: { type: String, required: true },
    currentVersion: { type: Number, default: 1 },
    versions: [DocumentVersionSchema],
    directShares: [DirectShareSchema],
    groupShares: [GroupShareSchema],
    isDeleted: { type: Boolean, default: false, index: true },
    deletedAt: { type: Date, default: null },
    deletedBy: { type: Schema.Types.ObjectId, ref: 'User', default: null },
    purgeAfter: { type: Date, default: null },
    lockVersion: { type: Number, default: 1 },
  },
  {
    timestamps: true,
  }
);

// Indexes for fast querying as document count grows:
DocumentSchema.index({ owner: 1, isDeleted: 1 });
DocumentSchema.index({ 'directShares.user': 1, isDeleted: 1 });
DocumentSchema.index({ 'groupShares.group': 1, isDeleted: 1 });
DocumentSchema.index({ filename: 'text' });
DocumentSchema.index({ purgeAfter: 1 }, { expireAfterSeconds: 0 }); // MongoDB TTL index for auto-purge

export const DocumentModel = mongoose.model<IDocumentItem>('Document', DocumentSchema);
