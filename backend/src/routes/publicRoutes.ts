import { Router } from 'express';
import { PublicLinkController } from '../controllers/PublicLinkController.js';

const router = Router();

// Unauthenticated public temporary view link endpoints
router.get('/:token', PublicLinkController.viewPublicLink);
router.get('/:token/content', PublicLinkController.streamPublicContent);

export default router;
