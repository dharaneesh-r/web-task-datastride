import { Request, Response, NextFunction } from 'express';
import { Types } from 'mongoose';
import crypto from 'crypto';
import fs from 'fs';
import { ShareLink } from '../models/ShareLink.js';
import { DocumentModel } from '../models/Document.js';
import { AuthenticatedRequest } from '../middlewares/authMiddleware.js';
import { AuthorizationEngine } from '../services/authorizationEngine.js';
import { StorageService } from '../services/storageService.js';
import { AuditService } from '../services/auditService.js';

export class PublicLinkController {
  /**
   * Helper to hash raw token with SHA-256 for secure database storage
   */
  private static hashToken(rawToken: string): string {
    return crypto.createHash('sha256').update(rawToken).digest('hex');
  }

  /**
   * Create temporary share link (Owner or Admin only)
   * REQUIREMENT 9: Store only token hash in the DB
   */
  static async createLink(
    req: AuthenticatedRequest,
    res: Response,
    next: NextFunction
  ): Promise<void> {
    try {
      const user = req.user!;
      const { id } = req.params;
      const { durationMinutes } = req.body; // e.g. 15, 60, 1440

      if (!Types.ObjectId.isValid(id)) {
        res.status(404).json({ error: 'Document not found.' });
        return;
      }

      const doc = await DocumentModel.findById(id);
      if (!doc || doc.isDeleted) {
        res.status(404).json({ error: 'Document not found or unavailable.' });
        return;
      }

      const access = await AuthorizationEngine.evaluateDocumentAccess(user, doc);
      if (access.effectivePermission !== 'owner' && access.effectivePermission !== 'admin') {
        res.status(403).json({
          error: 'Only the document owner or an administrator can generate temporary share links.',
        });
        return;
      }

      const minutes = parseInt(durationMinutes, 10);
      if (isNaN(minutes) || minutes < 1 || minutes > 43200) {
        res.status(400).json({ error: 'Invalid duration. Must be between 1 minute and 43,200 minutes (30 days).' });
        return;
      }

      // Generate a cryptographically secure 64-hex character token
      const rawToken = crypto.randomBytes(32).toString('hex');
      const tokenHash = PublicLinkController.hashToken(rawToken);
      const expiresAt = new Date(Date.now() + minutes * 60 * 1000);

      const link = await ShareLink.create({
        tokenHash,
        tokenHint: `${rawToken.substring(0, 8)}...`,
        document: doc._id,
        createdBy: user._id,
        expiresAt,
        isRevoked: false,
      });

      await AuditService.log({
        action: 'CREATE_LINK',
        actor: user._id,
        targetDocument: doc._id,
        details: { durationMinutes: minutes, expiresAt, tokenHint: link.tokenHint },
        ip: req.ip,
      });

      // Return rawToken only to creator once; DB stores only tokenHash
      res.status(201).json({
        message: 'Temporary share link generated.',
        link: {
          _id: link._id,
          token: rawToken,
          tokenHint: link.tokenHint,
          expiresAt: link.expiresAt,
          isRevoked: link.isRevoked,
          createdAt: link.createdAt,
        },
      });
    } catch (err) {
      next(err);
    }
  }

  /**
   * List active/existing share links for a document (Owner or Admin)
   */
  static async listDocumentLinks(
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
      if (!doc || doc.isDeleted) {
        res.status(404).json({ error: 'Document not found or unavailable.' });
        return;
      }

      const access = await AuthorizationEngine.evaluateDocumentAccess(user, doc);
      if (access.effectivePermission !== 'owner' && access.effectivePermission !== 'admin') {
        res.status(403).json({
          error: 'Only the document owner or an administrator can view share links.',
        });
        return;
      }

      const links = await ShareLink.find({ document: doc._id })
        .populate('createdBy', 'name')
        .sort({ createdAt: -1 })
        .exec();

      res.json({
        links: links.map((l) => ({
          _id: l._id,
          tokenHint: l.tokenHint || 'Link',
          expiresAt: l.expiresAt,
          isRevoked: l.isRevoked,
          isExpired: l.isExpired(),
          createdBy: (l.createdBy as any)?.name || 'User',
          createdAt: l.createdAt,
        })),
      });
    } catch (err) {
      next(err);
    }
  }

  /**
   * Revoke a temporary share link early (Owner or Admin)
   */
  static async revokeLink(
    req: AuthenticatedRequest,
    res: Response,
    next: NextFunction
  ): Promise<void> {
    try {
      const user = req.user!;
      const { linkId } = req.params;

      if (!Types.ObjectId.isValid(linkId)) {
        res.status(404).json({ error: 'Link not found.' });
        return;
      }

      const link = await ShareLink.findById(linkId).populate('document');
      if (!link) {
        res.status(404).json({ error: 'Link not found.' });
        return;
      }

      const doc = link.document as any;
      const access = await AuthorizationEngine.evaluateDocumentAccess(user, doc);
      if (access.effectivePermission !== 'owner' && access.effectivePermission !== 'admin') {
        res.status(403).json({
          error: 'Only the document owner or an administrator can revoke share links.',
        });
        return;
      }

      link.isRevoked = true;
      link.revokedAt = new Date();
      await link.save();

      await AuditService.log({
        action: 'REVOKE_LINK',
        actor: user._id,
        targetDocument: doc._id,
        details: { linkId: link._id },
        ip: req.ip,
      });

      res.json({ message: 'Temporary share link has been revoked.' });
    } catch (err) {
      next(err);
    }
  }

  /**
   * Public View: Access document via temporary token (Unauthenticated public endpoint)
   */
  static async viewPublicLink(req: Request, res: Response, next: NextFunction): Promise<void> {
    try {
      const { token } = req.params;

      if (!token) {
        res.status(400).json({ error: 'Missing share token.' });
        return;
      }

      const tokenHash = PublicLinkController.hashToken(token);
      const link = await ShareLink.findOne({ tokenHash }).populate({
        path: 'document',
        populate: { path: 'owner', select: 'name' },
      });

      if (!link) {
        res.status(404).json({ error: 'Invalid or non-existent share link.' });
        return;
      }

      if (link.isRevoked) {
        res.status(410).json({
          error: 'This share link was revoked by the document owner and is no longer accessible.',
          isExpired: true,
        });
        return;
      }

      if (new Date() > link.expiresAt) {
        res.status(410).json({
          error: 'This share link has expired. Access is no longer permitted.',
          isExpired: true,
        });
        return;
      }

      const doc = link.document as any;
      if (!doc || doc.isDeleted) {
        res.status(404).json({ error: 'Document is no longer available.' });
        return;
      }

      const remainingSeconds = Math.max(0, Math.floor((link.expiresAt.getTime() - Date.now()) / 1000));

      // Read text/CSV preview snippet if plain text or CSV for inline rendering
      let inlinePreview: string | null = null;
      if (doc.fileType === 'TXT' || doc.fileType === 'CSV') {
        try {
          const filePath = StorageService.getAbsolutePath(doc.storagePath);
          if (fs.existsSync(filePath)) {
            const content = fs.readFileSync(filePath, 'utf-8');
            inlinePreview = content.slice(0, 5000); // First 5KB preview
          }
        } catch {}
      }

      res.json({
        document: {
          filename: doc.filename,
          fileType: doc.fileType,
          mimeType: doc.mimeType,
          size: doc.size,
          ownerName: doc.owner?.name || 'Workspace User',
          currentVersion: doc.currentVersion,
          updatedAt: doc.updatedAt,
          inlinePreview,
        },
        link: {
          expiresAt: link.expiresAt,
          remainingSeconds,
        },
      });
    } catch (err) {
      next(err);
    }
  }

  /**
   * Public stream of the file content via token
   */
  static async streamPublicContent(req: Request, res: Response, next: NextFunction): Promise<void> {
    try {
      const { token } = req.params;

      const tokenHash = PublicLinkController.hashToken(token);
      const link = await ShareLink.findOne({ tokenHash }).populate('document');
      if (!link || link.isRevoked || new Date() > link.expiresAt) {
        res.status(410).json({ error: 'Link has expired or was revoked.' });
        return;
      }

      const doc = link.document as any;
      if (!doc || doc.isDeleted) {
        res.status(404).json({ error: 'Document unavailable.' });
        return;
      }

      const filePath = StorageService.getAbsolutePath(doc.storagePath);
      if (!fs.existsSync(filePath)) {
        res.status(404).json({ error: 'File content missing.' });
        return;
      }

      res.setHeader('Content-Type', doc.mimeType);
      res.setHeader('Content-Disposition', `inline; filename="${doc.filename}"`);
      fs.createReadStream(filePath).pipe(res);
    } catch (err) {
      next(err);
    }
  }
}
