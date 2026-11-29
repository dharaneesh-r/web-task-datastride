import { Router } from 'express';
import { AuthController } from '../controllers/AuthController.js';
import { authenticateToken } from '../middlewares/authMiddleware.js';

const router = Router();

router.post('/login', AuthController.login);
router.post('/demo-login', AuthController.demoLogin);
router.get('/me', authenticateToken, AuthController.me);

export default router;
