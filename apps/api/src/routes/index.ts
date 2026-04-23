import { Router } from 'express';
import webhookRouter from './webhook';
import authRouter from './auth';
import adminRouter from './admin';

const router = Router();

router.use('/webhook', webhookRouter);
router.use('/auth', authRouter);
router.use('/admin', adminRouter);

export default router;
