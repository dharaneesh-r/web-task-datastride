import { Response, NextFunction } from 'express';
import { Types } from 'mongoose';
import { DocumentModel } from '../models/Document.js';
import { AuthenticatedRequest } from '../middlewares/authMiddleware.js';
import { AuthorizationEngine } from '../services/authorizationEngine.js';
import { StorageService } from '../services/storageService.js';
import { ShareLink } from '../models/ShareLink.js';
import { AuditService } from '../services/auditService.js';
import { DocumentView } from '../views/documentView.js';

export class TrashController {
  /**
   * List trashed documents visible to user
   */
  static async listTrash(
    req: AuthenticatedRequest,
    res: Response,
    next: NextFunction
  ): Promise<void> {
    try {
      const user = req.user!;
      const baseFilter = await AuthorizationEngine.getVisibleDocumentsFilter(user, true);

      const docs = await DocumentModel.find(baseFilter)
        .populate('owner', 'name email role')
        .populate('deletedBy', 'name email')
        .sort({ deletedAt: -1 })
        .exec();

      const accessMap = new Map();
      for (const doc of docs) {
        const access = await AuthorizationEngine.evaluateDocumentAccess(user, doc);
        accessMap.set(doc._id.toString(), access);
      }

      const formatted = DocumentView.formatMany(docs, accessMap);
      res.json({ documents: formatted });
    } catch (err) {
      next(err);
    }
  }

  /**
   * Soft-delete a document (move to trash)
   */
  static async softDelete(
    req: AuthenticatedRequest,
    res: Response,
    next: NextFunction
  ): Promise<void> {
    try {
      const user = req.user!;
      const { id } = req.params;

      if (!Types.ObjectId.isValid(id)) {
        res.status(404).json({ error: 'Document not found.' });
        return;
      }

      // Hard rule: Viewers can never remove anything
      if (user.role === 'Viewer') {
        res.status(403).json({ error: 'Viewers are not permitted to delete documents.' });
        return;
      }

      const doc = await DocumentModel.findById(id);
      if (!doc || doc.isDeleted) {
        res.status(404).json({ error: 'Document not found or already in trash.' });
        return;
      }

      const access = await AuthorizationEngine.evaluateDocumentAccess(user, doc);
      if (!access.canDelete) {
        res.status(403).json({ error: 'You do not have permission to delete this document.' });
        return;
      }

      const now = new Date();
      const purgeDate = new Date(now.getTime() + 7 * 24 * 60 * 60 * 1000); // 7 days retention

      doc.isDeleted = true;
      doc.deletedAt = now;
      doc.deletedBy = user._id;
      doc.purgeAfter = purgeDate;

      await doc.save();

      // Revoke any active temporary share links
      await ShareLink.updateMany(
        { document: doc._id, isRevoked: false },
        { isRevoked: true, revokedAt: now }
      );

      await AuditService.log({
        action: 'SOFT_DELETE',
        actor: user._id,
        targetDocument: doc._id,
        details: { filename: doc.filename, purgeAfter: purgeDate },
        ip: req.ip,
      });

      res.json({
        message: 'Document moved to trash. It will be permanently removed in 7 days.',
      });
    } catch (err) {
      next(err);
    }
  }

  /**
   * Restore a soft-deleted document
   */
  static async restore(
    req: AuthenticatedRequest,
    res: Response,
    next: NextFunction
  ): Promise<void> {
    try {
      const user = req.user!;
      const { id } = req.params;

      if (!Types.ObjectId.isValid(id)) {
        res.status(404).json({ error: 'Document not found.' });
        return;
      }

      const doc = await DocumentModel.findById(id);
      if (!doc || !doc.isDeleted) {
        res.status(404).json({ error: 'Document not found in trash.' });
        return;
      }

      const access = await AuthorizationEngine.evaluateDocumentAccess(user, doc);
      if (!access.canRestore) {
        res.status(403).json({
          error: 'Only the document owner or an administrator can restore documents.',
        });
        return;
      }

      doc.isDeleted = false;
      doc.deletedAt = null;
      doc.deletedBy = null;
      doc.purgeAfter = null;

      await doc.save();
      await doc.populate('owner', 'name email role');

      await AuditService.log({
        action: 'RESTORE',
        actor: user._id,
        targetDocument: doc._id,
        details: { filename: doc.filename },
        ip: req.ip,
      });

      const updatedAccess = await AuthorizationEngine.evaluateDocumentAccess(user, doc);
      res.json({
        message: 'Document restored successfully.',
        document: DocumentView.formatOne(doc, updatedAccess),
      });
    } catch (err) {
      next(err);
    }
  }

  /**
   * Permanently delete a document
   */
  static async permanentDelete(
    req: AuthenticatedRequest,
    res: Response,
    next: NextFunction
  ): Promise<void> {
    try {
      const user = req.user!;
      const { id } = req.params;

      if (!Types.ObjectId.isValid(id)) {
        res.status(404).json({ error: 'Document not found.' });
        return;
      }

      const doc = await DocumentModel.findById(id);
      if (!doc) {
        res.status(404).json({ error: 'Document not found.' });
        return;
      }

      const access = await AuthorizationEngine.evaluateDocumentAccess(user, doc);
      if (!access.canPermanentDelete) {
        res.status(403).json({
          error: 'Only the document owner or an administrator can permanently delete documents.',
        });
        return;
      }

      // Delete physical files
      for (const version of doc.versions) {
        await StorageService.deleteFile(version.storagePath);
      }
      if (doc.storagePath) {
        await StorageService.deleteFile(doc.storagePath);
      }

      // Delete share links
      await ShareLink.deleteMany({ document: doc._id });

      // Delete document record
      await DocumentModel.findByIdAndDelete(doc._id);

      await AuditService.log({
        action: 'PERMANENT_DELETE',
        actor: user._id,
        targetDocument: doc._id,
        details: { filename: doc.filename },
        ip: req.ip,
      });

      res.json({ message: 'Document permanently deleted.' });
    } catch (err) {
      next(err);
    }
  }
}
