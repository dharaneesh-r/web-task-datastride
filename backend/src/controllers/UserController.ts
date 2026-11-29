import { Response, NextFunction } from 'express';
import { Types } from 'mongoose';
import { User, UserRole } from '../models/User.js';
import { AuthenticatedRequest } from '../middlewares/authMiddleware.js';
import { AuditService } from '../services/auditService.js';
import { UserView } from '../views/userView.js';

export class UserController {
  /**
   * List all workspace users (for sharing and admin management)
   */
  static async listUsers(
    req: AuthenticatedRequest,
    res: Response,
    next: NextFunction
  ): Promise<void> {
    try {
      const users = await User.find().sort({ name: 1 }).exec();
      res.json({ users: UserView.formatMany(users) });
    } catch (err) {
      next(err);
    }
  }

  /**
   * Update a user's role (Admin only)
   * REQUIREMENT 5.3: Role changes take effect immediately!
   */
  static async updateRole(
    req: AuthenticatedRequest,
    res: Response,
    next: NextFunction
  ): Promise<void> {
    try {
      const admin = req.user!;
      const { id } = req.params;
      const { role } = req.body;

      if (!Types.ObjectId.isValid(id)) {
        res.status(400).json({ error: 'Invalid user ID.' });
        return;
      }

      if (!['Admin', 'Editor', 'Viewer'].includes(role)) {
        res.status(400).json({
          error: "Invalid role specified. Must be one of: 'Admin', 'Editor', 'Viewer'.",
        });
        return;
      }

      const targetUser = await User.findById(id);
      if (!targetUser) {
        res.status(404).json({ error: 'User not found.' });
        return;
      }

      const oldRole = targetUser.role;
      targetUser.role = role as UserRole;
      await targetUser.save();

      await AuditService.log({
        action: 'ROLE_CHANGE',
        actor: admin._id,
        targetUser: targetUser._id,
        details: { oldRole, newRole: role, userName: targetUser.name },
        ip: req.ip,
      });

      res.json({
        message: `Role for ${targetUser.name} updated to ${role}.`,
        user: UserView.formatOne(targetUser),
      });
    } catch (err) {
      next(err);
    }
  }
}
