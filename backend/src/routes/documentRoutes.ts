import { Router } from 'express';
import { DocumentController } from '../controllers/DocumentController.js';
import { authenticateToken, requireEditorOrAdmin } from '../middlewares/authMiddleware.js';
import { handleUpload } from '../middlewares/uploadMiddleware.js';

const router = Router();

router.use(authenticateToken);

// Document Listing and Details
router.get('/', DocumentController.listDocuments);
router.get('/:id', DocumentController.getDocument);
router.get('/:id/download', DocumentController.downloadDocument);
router.get('/:id/versions/:versionNumber/download', DocumentController.downloadVersion);
router.get('/:id/csv-inspect', DocumentController.getCsvInspection);

// Uploads (Viewers strictly forbidden)
router.post('/upload', requireEditorOrAdmin, handleUpload('file'), DocumentController.uploadDocument);
router.post('/:id/versions', requireEditorOrAdmin, handleUpload('file'), DocumentController.uploadNewVersion);

export default router;
