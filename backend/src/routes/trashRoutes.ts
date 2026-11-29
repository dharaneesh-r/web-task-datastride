import { Router } from 'express';
import { TrashController } from '../controllers/TrashController.js';
import { authenticateToken, requireEditorOrAdmin } from '../middlewares/authMiddleware.js';

const router = Router();

router.use(authenticateToken);

// List trashed documents (metadata or full content depending on role/ownership)
router.get('/', TrashController.listTrash);

// Soft delete
router.delete('/:id', requireEditorOrAdmin, TrashController.softDelete);

// Restore
router.post('/:id/restore', requireEditorOrAdmin, TrashController.restore);

// Permanent delete
router.delete('/:id/permanent', requireEditorOrAdmin, TrashController.permanentDelete);

export default router;
