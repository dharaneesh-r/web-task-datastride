import { Response, NextFunction } from 'express';
import { Types } from 'mongoose';
import path from 'path';
import fs from 'fs';
import { DocumentModel } from '../models/Document.js';
import { AuthenticatedRequest } from '../middlewares/authMiddleware.js';
import { AuthorizationEngine } from '../services/authorizationEngine.js';
import { StorageService } from '../services/storageService.js';
import { ConcurrencyService } from '../services/concurrencyService.js';
import { CsvService } from '../services/csvService.js';
import { AuditService } from '../services/auditService.js';
import { DocumentView } from '../views/documentView.js';

export class DocumentController {
  /**
   * Upload a brand new document
   */
  static async uploadDocument(
    req: AuthenticatedRequest,
    res: Response,
    next: NextFunction
  ): Promise<void> {
    try {
      const user = req.user!;

      // Enforce: Viewers can never create documents
      if (user.role === 'Viewer') {
        res.status(403).json({ error: 'Viewers are not permitted to upload documents.' });
        return;
      }

      const file = req.file;
      if (!file) {
        res.status(400).json({ error: 'No file uploaded.' });
        return;
      }

      const validation = StorageService.validateFile(file);
      if (!validation.isValid) {
        res.status(400).json({ error: validation.error });
        return;
      }

      // Save file permanently
      const { storagePath, size } = await StorageService.saveFile(file);
      const filename = path.basename(file.originalname);

      // Create Document in MongoDB
      const doc = await DocumentModel.create({
        filename,
        fileType: validation.fileType,
        mimeType: file.mimetype,
        size,
        owner: user._id,
        storagePath,
        currentVersion: 1,
        versions: [
          {
            versionNumber: 1,
            storagePath,
            filename,
            mimeType: file.mimetype,
            size,
            uploadedBy: user._id,
            uploadedAt: new Date(),
          },
        ],
        directShares: [],
        groupShares: [],
        isDeleted: false,
      });

      await doc.populate('owner', 'name email role');

      // Audit Log
      await AuditService.log({
        action: 'UPLOAD',
        actor: user._id,
        targetDocument: doc._id,
        details: { filename, size, fileType: validation.fileType },
        ip: req.ip,
      });

      const access = await AuthorizationEngine.evaluateDocumentAccess(user, doc);
      res.status(201).json({
        message: 'Document uploaded successfully.',
        document: DocumentView.formatOne(doc, access),
      });
    } catch (err) {
      next(err);
    }
  }

  /**
   * List searchable and filterable documents visible to current user
   */
  static async listDocuments(
    req: AuthenticatedRequest,
    res: Response,
    next: NextFunction
  ): Promise<void> {
    try {
      const user = req.user!;
      const { search, fileType } = req.query;

      const baseFilter = await AuthorizationEngine.getVisibleDocumentsFilter(user, false);
      const queryFilter: any = { ...baseFilter };

      if (search && typeof search === 'string' && search.trim()) {
        queryFilter.filename = { $regex: search.trim(), $options: 'i' };
      }

      if (fileType && typeof fileType === 'string' && ['PDF', 'CSV', 'TXT'].includes(fileType.toUpperCase())) {
        queryFilter.fileType = fileType.toUpperCase();
      }

      const docs = await DocumentModel.find(queryFilter)
        .populate('owner', 'name email role')
        .populate('directShares.user', 'name email role')
        .populate('groupShares.group', 'name')
        .populate('versions.uploadedBy', 'name')
        .sort({ updatedAt: -1 })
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
   * Get single document details
   */
  static async getDocument(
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

      const doc = await DocumentModel.findById(id)
        .populate('owner', 'name email role')
        .populate('directShares.user', 'name email role')
        .populate('groupShares.group', 'name')
        .populate('versions.uploadedBy', 'name')
        .exec();

      if (!doc || doc.isDeleted) {
        res.status(404).json({ error: 'Document not found or unavailable.' });
        return;
      }

      const access = await AuthorizationEngine.evaluateDocumentAccess(user, doc);
      if (!access.hasAccess || (!access.canViewContent && !access.canEdit)) {
        res.status(404).json({ error: 'Document not found or access denied.' });
        return;
      }

      res.json({ document: DocumentView.formatOne(doc, access) });
    } catch (err) {
      next(err);
    }
  }

  /**
   * Download the latest version of a document
   */
  static async downloadDocument(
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
      if (!access.hasAccess || !access.canViewContent) {
        res.status(404).json({ error: 'Document not found or permission denied.' });
        return;
      }

      const filePath = StorageService.getAbsolutePath(doc.storagePath);
      if (!fs.existsSync(filePath)) {
        res.status(404).json({ error: 'Physical document file missing on disk.' });
        return;
      }

      await AuditService.log({
        action: 'DOWNLOAD',
        actor: user._id,
        targetDocument: doc._id,
        details: { filename: doc.filename, version: doc.currentVersion },
        ip: req.ip,
      });

      res.download(filePath, doc.filename);
    } catch (err) {
      next(err);
    }
  }

  /**
   * Upload a new version of an existing document (Handles simultaneous uploads safely)
   */
  static async uploadNewVersion(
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

      // Hard rule: Viewers can never change anything
      if (user.role === 'Viewer') {
        res.status(403).json({ error: 'Viewers are not permitted to upload new versions.' });
        return;
      }

      const doc = await DocumentModel.findById(id);
      if (!doc || doc.isDeleted) {
        res.status(404).json({ error: 'Document not found or unavailable.' });
        return;
      }

      const access = await AuthorizationEngine.evaluateDocumentAccess(user, doc);
      if (!access.hasAccess || !access.canUploadVersion) {
        res.status(403).json({ error: 'You do not have permission to upload new versions for this document.' });
        return;
      }

      const file = req.file;
      if (!file) {
        res.status(400).json({ error: 'No file uploaded.' });
        return;
      }

      const validation = StorageService.validateFile(file);
      if (!validation.isValid) {
        res.status(400).json({ error: validation.error });
        return;
      }

      // Save file permanently
      const { storagePath, size } = await StorageService.saveFile(file);
      const filename = path.basename(file.originalname);

      // ConcurrencyService guarantees atomic serialized version appending
      const updatedDoc = await ConcurrencyService.appendVersionSafely(doc._id, {
        storagePath,
        filename,
        mimeType: file.mimetype,
        size,
        uploadedBy: user._id,
      });

      await AuditService.log({
        action: 'NEW_VERSION',
        actor: user._id,
        targetDocument: doc._id,
        details: { filename, size, version: updatedDoc.currentVersion },
        ip: req.ip,
      });

      const updatedAccess = await AuthorizationEngine.evaluateDocumentAccess(user, updatedDoc);
      res.json({
        message: 'New version uploaded successfully.',
        document: DocumentView.formatOne(updatedDoc, updatedAccess),
      });
    } catch (err) {
      next(err);
    }
  }

  /**
   * Download a specific version of a document
   */
  static async downloadVersion(
    req: AuthenticatedRequest,
    res: Response,
    next: NextFunction
  ): Promise<void> {
    try {
      const user = req.user!;
      const { id, versionNumber } = req.params;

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
      if (!access.hasAccess || !access.canViewContent) {
        res.status(404).json({ error: 'Document not found or permission denied.' });
        return;
      }

      const vNum = parseInt(versionNumber, 10);
      const version = doc.versions.find((v) => v.versionNumber === vNum);

      if (!version) {
        res.status(404).json({ error: `Version ${vNum} does not exist.` });
        return;
      }

      const filePath = StorageService.getAbsolutePath(version.storagePath);
      if (!fs.existsSync(filePath)) {
        res.status(404).json({ error: 'Version file missing on disk.' });
        return;
      }

      await AuditService.log({
        action: 'DOWNLOAD',
        actor: user._id,
        targetDocument: doc._id,
        details: { filename: version.filename, version: vNum },
        ip: req.ip,
      });

      res.download(filePath, version.filename);
    } catch (err) {
      next(err);
    }
  }

  /**
   * Inspect CSV file
   */
  static async getCsvInspection(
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
      if (!doc || doc.fileType !== 'CSV') {
        res.status(404).json({ error: 'CSV Document not found.' });
        return;
      }

      const access = await AuthorizationEngine.evaluateDocumentAccess(user, doc);
      if (!access.hasAccess || !access.canViewContent) {
        res.status(404).json({ error: 'Access denied.' });
        return;
      }

      const inspection = await CsvService.inspectCsv(doc.storagePath);
      res.json({ inspection });
    } catch (err) {
      next(err);
    }
  }
}
