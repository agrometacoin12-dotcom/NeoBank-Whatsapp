import { Router } from 'express';
import { adminLogin, getProfile } from '../controllers/auth.controller';
import { requireAuth } from '../middleware/auth';
import { authLimiter } from '../middleware/rateLimiter';

const router = Router();

router.post('/login', authLimiter, adminLogin);
router.get('/profile', requireAuth, getProfile);

export default router;
