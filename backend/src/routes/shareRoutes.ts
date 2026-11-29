import { Router } from 'express';
import { ShareController } from '../controllers/ShareController.js';
import { PublicLinkController } from '../controllers/PublicLinkController.js';
import { authenticateToken } from '../middlewares/authMiddleware.js';

const router = Router();

router.use(authenticateToken);

// Direct User Sharing
router.post('/documents/:id/users', ShareController.addDirectShare);
router.delete('/documents/:id/users/:targetUserId', ShareController.removeDirectShare);

// Group Sharing
router.post('/documents/:id/groups', ShareController.addGroupShare);
router.delete('/documents/:id/groups/:groupId', ShareController.removeGroupShare);

// Temporary Public Share Links (Creation and Management)
router.post('/documents/:id/temporary-links', PublicLinkController.createLink);
router.get('/documents/:id/temporary-links', PublicLinkController.listDocumentLinks);
router.delete('/temporary-links/:linkId', PublicLinkController.revokeLink);

export default router;
