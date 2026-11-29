import { Types } from 'mongoose';
import { DocumentModel, IDocumentItem, IDocumentVersion } from '../models/Document.js';
import { StorageService } from './storageService.js';

export class ConcurrencyService {
  private static locks: Map<string, Promise<void>> = new Map();

  /**
   * Acquires a serialized lock for operations on a specific document
   */
  private static async acquireLock(documentId: string): Promise<() => void> {
    while (this.locks.has(documentId)) {
      try {
        await this.locks.get(documentId);
      } catch {
        // Continue even if previous operation errored
      }
    }

    let release: () => void = () => {};
    const lockPromise = new Promise<void>((resolve) => {
      release = resolve;
    });

    this.locks.set(documentId, lockPromise);

    return () => {
      this.locks.delete(documentId);
      release();
    };
  }

  /**
   * Safely adds a new version to a document with guaranteed atomic ordering.
   * If two requests race to upload a new version simultaneously, both are sequenced
   * so that no file is lost and history stays strictly monotonic.
   */
  static async appendVersionSafely(
    documentId: string | Types.ObjectId,
    versionData: {
      storagePath: string;
      filename: string;
      mimeType: string;
      size: number;
      uploadedBy: Types.ObjectId;
    }
  ): Promise<IDocumentItem> {
    const docIdStr = documentId.toString();
    const releaseLock = await this.acquireLock(docIdStr);

    try {
      // Fetch latest state inside lock
      const doc = await DocumentModel.findById(documentId);
      if (!doc) {
        // If document doesn't exist, purge file and throw
        await StorageService.deleteFile(versionData.storagePath);
        throw new Error('Document not found');
      }

      const nextVersionNumber = (doc.currentVersion || doc.versions.length || 0) + 1;

      const newVersion: IDocumentVersion = {
        versionNumber: nextVersionNumber,
        storagePath: versionData.storagePath,
        filename: versionData.filename,
        mimeType: versionData.mimeType,
        size: versionData.size,
        uploadedBy: versionData.uploadedBy,
        uploadedAt: new Date(),
      };

      // Atomic push and update
      const updatedDoc = await DocumentModel.findByIdAndUpdate(
        documentId,
        {
          $push: { versions: newVersion },
          $inc: { lockVersion: 1 },
          $set: {
            currentVersion: nextVersionNumber,
            storagePath: versionData.storagePath,
            size: versionData.size,
            filename: versionData.filename,
            mimeType: versionData.mimeType,
            updatedAt: new Date(),
          },
        },
        { new: true }
      ).populate('owner', 'name email role');

      if (!updatedDoc) {
        throw new Error('Failed to update document version atomically');
      }

      return updatedDoc;
    } catch (err) {
      // Guarantee cleanup on failure
      await StorageService.deleteFile(versionData.storagePath);
      throw err;
    } finally {
      releaseLock();
    }
  }
}
