import { Router } from 'express';
import { UserController } from '../controllers/UserController.js';
import { authenticateToken, requireAdmin } from '../middlewares/authMiddleware.js';

const router = Router();

router.use(authenticateToken);

router.get('/', UserController.listUsers);
router.patch('/:id/role', requireAdmin, UserController.updateRole);

export default router;
