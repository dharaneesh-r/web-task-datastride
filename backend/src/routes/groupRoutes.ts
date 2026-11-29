import { Router } from 'express';
import { GroupController } from '../controllers/GroupController.js';
import { authenticateToken, requireAdmin } from '../middlewares/authMiddleware.js';

const router = Router();

router.use(authenticateToken);

// Authenticated users can list groups (for sharing)
router.get('/', GroupController.listGroups);

// Admin-only group mutations
router.post('/', requireAdmin, GroupController.createGroup);
router.post('/:groupId/members', requireAdmin, GroupController.addMember);
router.delete('/:groupId/members/:userId', requireAdmin, GroupController.removeMember);
router.delete('/:groupId', requireAdmin, GroupController.deleteGroup);

export default router;
