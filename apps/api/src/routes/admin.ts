import { Router } from 'express';
import {
  getStats,
  listUsers,
  getUser,
  updateUserStatus,
  creditUserAccount,
  listTransactions,
} from '../controllers/admin.controller';
import { requireAuth } from '../middleware/auth';
import { apiLimiter } from '../middleware/rateLimiter';

const router = Router();

router.use(requireAuth, apiLimiter);

router.get('/stats', getStats);

router.get('/users', listUsers);
router.get('/users/:id', getUser);
router.patch('/users/:id/status', updateUserStatus);
router.post('/users/:id/credit', creditUserAccount);

router.get('/transactions', listTransactions);

export default router;
