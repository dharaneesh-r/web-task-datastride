import mongoose, { Document as MongooseDoc, Schema, Types } from 'mongoose';

export type AuditAction =
  | 'UPLOAD'
  | 'DOWNLOAD'
  | 'NEW_VERSION'
  | 'SOFT_DELETE'
  | 'RESTORE'
  | 'PERMANENT_DELETE'
  | 'SHARE_ADD'
  | 'SHARE_REMOVE'
  | 'GROUP_SHARE_ADD'
  | 'GROUP_SHARE_REMOVE'
  | 'CREATE_LINK'
  | 'REVOKE_LINK'
  | 'ROLE_CHANGE'
  | 'GROUP_CREATE'
  | 'GROUP_MEMBER_ADD'
  | 'GROUP_MEMBER_REMOVE';

export interface IAuditLog extends MongooseDoc {
  action: AuditAction;
  actor: Types.ObjectId;
  targetDocument?: Types.ObjectId | null;
  targetUser?: Types.ObjectId | null;
  targetGroup?: Types.ObjectId | null;
  details?: Record<string, any>;
  ip?: string;
  createdAt: Date;
}

const AuditLogSchema = new Schema<IAuditLog>(
  {
    action: { type: String, required: true, index: true },
    actor: { type: Schema.Types.ObjectId, ref: 'User', required: true, index: true },
    targetDocument: { type: Schema.Types.ObjectId, ref: 'Document', default: null, index: true },
    targetUser: { type: Schema.Types.ObjectId, ref: 'User', default: null },
    targetGroup: { type: Schema.Types.ObjectId, ref: 'Group', default: null },
    details: { type: Schema.Types.Mixed, default: {} },
    ip: { type: String, default: '' },
  },
  {
    timestamps: { createdAt: true, updatedAt: false },
  }
);

AuditLogSchema.index({ createdAt: -1 });

export const AuditLog = mongoose.model<IAuditLog>('AuditLog', AuditLogSchema);
