import { Types } from 'mongoose';
import { AuditLog, AuditAction } from '../models/AuditLog.js';

export class AuditService {
  static async log(params: {
    action: AuditAction;
    actor: Types.ObjectId | string;
    targetDocument?: Types.ObjectId | string | null;
    targetUser?: Types.ObjectId | string | null;
    targetGroup?: Types.ObjectId | string | null;
    details?: Record<string, any>;
    ip?: string;
  }): Promise<void> {
    try {
      await AuditLog.create({
        action: params.action,
        actor: new Types.ObjectId(params.actor.toString()),
        targetDocument: params.targetDocument ? new Types.ObjectId(params.targetDocument.toString()) : null,
        targetUser: params.targetUser ? new Types.ObjectId(params.targetUser.toString()) : null,
        targetGroup: params.targetGroup ? new Types.ObjectId(params.targetGroup.toString()) : null,
        details: params.details || {},
        ip: params.ip || '',
      });
    } catch (err) {
      console.error('[AuditService] Failed to record audit log:', err);
    }
  }
}
