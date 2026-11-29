import { DocumentModel } from '../models/Document.js';
import { ShareLink } from '../models/ShareLink.js';
import { StorageService } from './storageService.js';
import { AuditLog } from '../models/AuditLog.js';

export class TrashPurgeService {
  private static timer: NodeJS.Timeout | null = null;

  /**
   * Starts background recurring purge job (runs hourly)
   */
  static startScheduler(intervalMs: number = 60 * 60 * 1000): void {
    if (this.timer) return;

    // Run once on startup
    this.purgeExpiredDocuments().catch((err) => {
      console.error('Initial trash purge error:', err);
    });

    this.timer = setInterval(async () => {
      try {
        await this.purgeExpiredDocuments();
      } catch (err) {
        console.error('Error during scheduled trash purge:', err);
      }
    }, intervalMs);
  }

  /**
   * Stops background job
   */
  static stopScheduler(): void {
    if (this.timer) {
      clearInterval(this.timer);
      this.timer = null;
    }
  }

  /**
   * Purges all documents whose 7-day retention period has passed
   */
  static async purgeExpiredDocuments(): Promise<number> {
    const now = new Date();
    const expiredDocs = await DocumentModel.find({
      isDeleted: true,
      purgeAfter: { $lte: now },
    });

    let purgedCount = 0;

    for (const doc of expiredDocs) {
      // 1. Delete all version files from physical storage
      for (const version of doc.versions) {
        await StorageService.deleteFile(version.storagePath);
      }
      if (doc.storagePath) {
        await StorageService.deleteFile(doc.storagePath);
      }

      // 2. Delete all temporary share links
      await ShareLink.deleteMany({ document: doc._id });

      // 3. Delete document from database
      await DocumentModel.findByIdAndDelete(doc._id);

      purgedCount++;
    }

    if (purgedCount > 0) {
      console.log(`[TrashPurgeService] Auto-purged ${purgedCount} expired trash document(s).`);
    }

    return purgedCount;
  }
}
