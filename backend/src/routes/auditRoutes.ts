import { Router } from 'express';
import { AuditController } from '../controllers/AuditController.js';
import { authenticateToken, requireAdmin } from '../middlewares/authMiddleware.js';

const router = Router();

router.use(authenticateToken);
router.use(requireAdmin);

router.get('/', AuditController.listLogs);

export default router;
