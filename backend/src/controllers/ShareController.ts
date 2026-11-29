import { Response, NextFunction } from 'express';
import { Types } from 'mongoose';
import { DocumentModel } from '../models/Document.js';
import { User } from '../models/User.js';
import { Group } from '../models/Group.js';
import { AuthenticatedRequest } from '../middlewares/authMiddleware.js';
import { AuthorizationEngine } from '../services/authorizationEngine.js';
import { AuditService } from '../services/auditService.js';
import { DocumentView } from '../views/documentView.js';

export class ShareController {
  /**
   * Share document directly with a user
   */
  static async addDirectShare(
    req: AuthenticatedRequest,
    res: Response,
    next: NextFunction
  ): Promise<void> {
    try {
      const user = req.user!;
      const { id } = req.params;
      const { targetUserId, permission } = req.body; // permission: 'view' | 'edit'

      if (!Types.ObjectId.isValid(id) || !Types.ObjectId.isValid(targetUserId)) {
        res.status(400).json({ error: 'Invalid document or target user ID.' });
        return;
      }

      if (!['view', 'edit'].includes(permission)) {
        res.status(400).json({ error: "Permission must be either 'view' or 'edit'." });
        return;
      }

      const doc = await DocumentModel.findById(id);
      if (!doc || doc.isDeleted) {
        res.status(404).json({ error: 'Document not found or unavailable.' });
        return;
      }

      const access = await AuthorizationEngine.evaluateDocumentAccess(user, doc);
      if (!access.canShare) {
        res.status(403).json({ error: 'You do not have permission to share this document.' });
        return;
      }

      // Check target user
      const targetUser = await User.findById(targetUserId);
      if (!targetUser) {
        res.status(404).json({ error: 'Target user not found.' });
        return;
      }

      // RULE: "Viewers can never be given edit access."
      if (targetUser.role === 'Viewer' && permission === 'edit') {
        res.status(400).json({
          error: `Cannot grant 'edit' access to ${targetUser.name} because their role is 'Viewer'. Viewers can only be granted 'view' access.`,
        });
        return;
      }

      // RULE: "Editors can share but only give view access to someone else."
      if (user.role === 'Editor' && permission === 'edit') {
        res.status(403).json({
          error: "Editors are only permitted to grant 'view' access to other users.",
        });
        return;
      }

      // Check if already shared, update or push
      const existingIndex = doc.directShares.findIndex(
        (s) => s.user.toString() === targetUserId
      );

      if (existingIndex >= 0) {
        doc.directShares[existingIndex].permission = permission;
        doc.directShares[existingIndex].sharedBy = user._id;
        doc.directShares[existingIndex].sharedAt = new Date();
      } else {
        doc.directShares.push({
          user: new Types.ObjectId(targetUserId),
          permission,
          sharedBy: user._id,
          sharedAt: new Date(),
        });
      }

      await doc.save();
      await doc.populate('directShares.user', 'name email role');

      await AuditService.log({
        action: 'SHARE_ADD',
        actor: user._id,
        targetDocument: doc._id,
        targetUser: targetUser._id,
        details: { permission, targetUserName: targetUser.name },
        ip: req.ip,
      });

      const updatedAccess = await AuthorizationEngine.evaluateDocumentAccess(user, doc);
      res.json({
        message: `Successfully shared with ${targetUser.name}.`,
        document: DocumentView.formatOne(doc, updatedAccess),
      });
    } catch (err) {
      next(err);
    }
  }

  /**
   * Remove a direct share
   */
  static async removeDirectShare(
    req: AuthenticatedRequest,
    res: Response,
    next: NextFunction
  ): Promise<void> {
    try {
      const user = req.user!;
      const { id, targetUserId } = req.params;

      if (!Types.ObjectId.isValid(id) || !Types.ObjectId.isValid(targetUserId)) {
        res.status(400).json({ error: 'Invalid document or target user ID.' });
        return;
      }

      const doc = await DocumentModel.findById(id);
      if (!doc || doc.isDeleted) {
        res.status(404).json({ error: 'Document not found or unavailable.' });
        return;
      }

      const access = await AuthorizationEngine.evaluateDocumentAccess(user, doc);
      if (!access.canShare) {
        res.status(403).json({ error: 'You do not have permission to modify sharing on this document.' });
        return;
      }

      doc.directShares = doc.directShares.filter(
        (s) => s.user.toString() !== targetUserId
      );

      await doc.save();

      await AuditService.log({
        action: 'SHARE_REMOVE',
        actor: user._id,
        targetDocument: doc._id,
        targetUser: targetUserId,
        details: { targetUserId },
        ip: req.ip,
      });

      const updatedAccess = await AuthorizationEngine.evaluateDocumentAccess(user, doc);
      res.json({
        message: 'Share revoked successfully.',
        document: DocumentView.formatOne(doc, updatedAccess),
      });
    } catch (err) {
      next(err);
    }
  }

  /**
   * Share document with a group (Admin or authorized owner)
   */
  static async addGroupShare(
    req: AuthenticatedRequest,
    res: Response,
    next: NextFunction
  ): Promise<void> {
    try {
      const user = req.user!;
      const { id } = req.params;
      const { groupId, permission } = req.body;

      if (!Types.ObjectId.isValid(id) || !Types.ObjectId.isValid(groupId)) {
        res.status(400).json({ error: 'Invalid document or group ID.' });
        return;
      }

      if (!['view', 'edit'].includes(permission)) {
        res.status(400).json({ error: "Permission must be either 'view' or 'edit'." });
        return;
      }

      const doc = await DocumentModel.findById(id);
      if (!doc || doc.isDeleted) {
        res.status(404).json({ error: 'Document not found or unavailable.' });
        return;
      }

      const access = await AuthorizationEngine.evaluateDocumentAccess(user, doc);
      if (!access.canShare) {
        res.status(403).json({ error: 'You do not have permission to share this document.' });
        return;
      }

      // Check group exists
      const group = await Group.findById(groupId);
      if (!group) {
        res.status(404).json({ error: 'Group not found.' });
        return;
      }

      // Editors can share but only give view access
      if (user.role === 'Editor' && permission === 'edit') {
        res.status(403).json({
          error: "Editors are only permitted to grant 'view' access to groups.",
        });
        return;
      }

      const existingIndex = doc.groupShares.findIndex(
        (g) => g.group.toString() === groupId
      );

      if (existingIndex >= 0) {
        doc.groupShares[existingIndex].permission = permission;
        doc.groupShares[existingIndex].sharedBy = user._id;
        doc.groupShares[existingIndex].sharedAt = new Date();
      } else {
        doc.groupShares.push({
          group: new Types.ObjectId(groupId),
          permission,
          sharedBy: user._id,
          sharedAt: new Date(),
        });
      }

      await doc.save();
      await doc.populate('groupShares.group', 'name');

      await AuditService.log({
        action: 'GROUP_SHARE_ADD',
        actor: user._id,
        targetDocument: doc._id,
        targetGroup: group._id,
        details: { groupName: group.name, permission },
        ip: req.ip,
      });

      const updatedAccess = await AuthorizationEngine.evaluateDocumentAccess(user, doc);
      res.json({
        message: `Document shared with group ${group.name}.`,
        document: DocumentView.formatOne(doc, updatedAccess),
      });
    } catch (err) {
      next(err);
    }
  }

  /**
   * Revoke group share
   */
  static async removeGroupShare(
    req: AuthenticatedRequest,
    res: Response,
    next: NextFunction
  ): Promise<void> {
    try {
      const user = req.user!;
      const { id, groupId } = req.params;

      if (!Types.ObjectId.isValid(id) || !Types.ObjectId.isValid(groupId)) {
        res.status(400).json({ error: 'Invalid document or group ID.' });
        return;
      }

      const doc = await DocumentModel.findById(id);
      if (!doc || doc.isDeleted) {
        res.status(404).json({ error: 'Document not found or unavailable.' });
        return;
      }

      const access = await AuthorizationEngine.evaluateDocumentAccess(user, doc);
      if (!access.canShare) {
        res.status(403).json({ error: 'You do not have permission to modify sharing on this document.' });
        return;
      }

      doc.groupShares = doc.groupShares.filter(
        (g) => g.group.toString() !== groupId
      );

      await doc.save();

      await AuditService.log({
        action: 'GROUP_SHARE_REMOVE',
        actor: user._id,
        targetDocument: doc._id,
        targetGroup: groupId,
        details: { groupId },
        ip: req.ip,
      });

      const updatedAccess = await AuthorizationEngine.evaluateDocumentAccess(user, doc);
      res.json({
        message: 'Group share revoked successfully.',
        document: DocumentView.formatOne(doc, updatedAccess),
      });
    } catch (err) {
      next(err);
    }
  }
}
