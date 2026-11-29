import multer from 'multer';
import path from 'path';
import { Request, Response, NextFunction } from 'express';
import { MAX_FILE_SIZE, ALLOWED_EXTENSIONS, ALLOWED_MIME_TYPES } from '../services/storageService.js';

const storage = multer.memoryStorage();

const fileFilter = (
  req: Request,
  file: Express.Multer.File,
  cb: multer.FileFilterCallback
) => {
  const ext = path.extname(file.originalname).toLowerCase();
  const mime = file.mimetype.toLowerCase();

  const isExtAllowed = !!ALLOWED_EXTENSIONS[ext];
  const isMimeAllowed = !!ALLOWED_MIME_TYPES[mime];

  if (!isExtAllowed && !isMimeAllowed) {
    return cb(
      new Error(
        'Invalid file type. Only PDF (.pdf), CSV (.csv), and Plain Text (.txt) files up to 5 MB are allowed.'
      )
    );
  }

  cb(null, true);
};

export const upload = multer({
  storage,
  limits: {
    fileSize: MAX_FILE_SIZE,
  },
  fileFilter,
});

/**
 * Wrapper middleware to handle Multer-specific error codes (e.g. LIMIT_FILE_SIZE)
 */
export const handleUpload = (fieldName: string = 'file') => {
  const uploadSingle = upload.single(fieldName);

  return (req: Request, res: Response, next: NextFunction) => {
    uploadSingle(req, res, (err: any) => {
      if (err instanceof multer.MulterError) {
        if (err.code === 'LIMIT_FILE_SIZE') {
          return res.status(400).json({
            error: 'File size exceeds the 5 MB limit. Please select a smaller file.',
          });
        }
        return res.status(400).json({ error: `Upload error: ${err.message}` });
      } else if (err) {
        return res.status(400).json({ error: err.message });
      }
      next();
    });
  };
};
