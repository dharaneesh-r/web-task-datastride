import { Response, NextFunction } from 'express';
import { AuditLog } from '../models/AuditLog.js';
import { AuthenticatedRequest } from '../middlewares/authMiddleware.js';

export class AuditController {
  /**
   * List recent audit logs (Admin only)
   */
  static async listLogs(
    req: AuthenticatedRequest,
    res: Response,
    next: NextFunction
  ): Promise<void> {
    try {
      const logs = await AuditLog.find()
        .populate('actor', 'name email role')
        .populate('targetDocument', 'filename')
        .populate('targetUser', 'name email')
        .populate('targetGroup', 'name')
        .sort({ createdAt: -1 })
        .limit(100)
        .exec();

      res.json({ logs });
    } catch (err) {
      next(err);
    }
  }
}
