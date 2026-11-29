import fs from 'fs';
import path from 'path';
import { v4 as uuidv4 } from 'uuid';
import { AllowedFileType } from '../models/Document.js';

export const MAX_FILE_SIZE = 5 * 1024 * 1024; // 5 MB in bytes

export const ALLOWED_MIME_TYPES: Record<string, AllowedFileType> = {
  'application/pdf': 'PDF',
  'text/csv': 'CSV',
  'application/vnd.ms-excel': 'CSV', // some browsers send CSV as this
  'text/plain': 'TXT',
};

export const ALLOWED_EXTENSIONS: Record<string, AllowedFileType> = {
  '.pdf': 'PDF',
  '.csv': 'CSV',
  '.txt': 'TXT',
};

export class StorageService {
  private static uploadsDir = path.resolve(process.cwd(), 'uploads');

  /**
   * Initializes the storage directory
   */
  static init(): void {
    if (!fs.existsSync(this.uploadsDir)) {
      fs.mkdirSync(this.uploadsDir, { recursive: true });
    }
  }

  /**
   * Gets absolute path for an uploads file
   */
  static getAbsolutePath(relativePath: string): string {
    // Prevent directory traversal attacks
    const safePath = path.normalize(relativePath).replace(/^(\.\.[\/\\])+/, '');
    return path.resolve(this.uploadsDir, safePath);
  }

  /**
   * Validates file mime type, extension, size, and file content (magic bytes)
   */
  static validateFile(file: Express.Multer.File): { isValid: boolean; fileType?: AllowedFileType; error?: string } {
    if (!file) {
      return { isValid: false, error: 'No file was provided.' };
    }

    if (file.size > MAX_FILE_SIZE) {
      return {
        isValid: false,
        error: `File size exceeds the 5 MB limit (Current: ${(file.size / (1024 * 1024)).toFixed(2)} MB).`,
      };
    }

    const ext = path.extname(file.originalname).toLowerCase();
    const typeFromExt = ALLOWED_EXTENSIONS[ext];
    const typeFromMime = ALLOWED_MIME_TYPES[file.mimetype.toLowerCase()];

    if (!typeFromExt && !typeFromMime) {
      return {
        isValid: false,
        error: 'Invalid file type. Only PDF (.pdf), CSV (.csv), and Plain Text (.txt) files up to 5 MB are allowed.',
      };
    }

    const fileType = typeFromExt || typeFromMime;

    // Content (Magic Byte) Inspection
    const buffer = file.buffer || (file.path && fs.existsSync(file.path) ? fs.readFileSync(file.path) : null);
    if (buffer && buffer.length >= 4) {
      // Check for executable or compressed headers (MZ = .exe, PK = .zip/.jar, etc.)
      const isExe = buffer[0] === 0x4d && buffer[1] === 0x5a; // MZ header
      const isElf = buffer[0] === 0x7f && buffer[1] === 0x45 && buffer[2] === 0x4c && buffer[3] === 0x46; // ELF
      if (isExe || isElf) {
        return {
          isValid: false,
          error: 'Security rejection: Uploaded file content matches binary executable format.',
        };
      }

      if (fileType === 'PDF') {
        const header = buffer.subarray(0, 5).toString('ascii');
        if (!header.startsWith('%PDF-')) {
          return {
            isValid: false,
            error: 'Security rejection: File content does not match standard PDF magic byte signature (%PDF-).',
          };
        }
      }
    }

    return { isValid: true, fileType };
  }

  /**
   * Saves a buffer to a permanent unique storage file
   */
  static async saveFile(file: Express.Multer.File): Promise<{ storagePath: string; size: number }> {
    this.init();
    const ext = path.extname(file.originalname).toLowerCase();
    const uniqueFilename = `${uuidv4()}${ext}`;
    const destination = path.join(this.uploadsDir, uniqueFilename);

    if (file.path && fs.existsSync(file.path)) {
      // If multer saved it to disk temporarily, move/rename it
      await fs.promises.rename(file.path, destination);
    } else if (file.buffer) {
      await fs.promises.writeFile(destination, file.buffer);
    } else {
      throw new Error('Unable to read file content for storage');
    }

    return {
      storagePath: uniqueFilename,
      size: file.size,
    };
  }

  /**
   * Deletes a stored file from disk
   */
  static async deleteFile(storagePath: string): Promise<void> {
    try {
      const fullPath = this.getAbsolutePath(storagePath);
      if (fs.existsSync(fullPath)) {
        await fs.promises.unlink(fullPath);
      }
    } catch (err) {
      console.error(`Error deleting physical file ${storagePath}:`, err);
    }
  }
}
