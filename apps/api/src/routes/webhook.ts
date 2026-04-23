import { Router } from 'express';
import { handleWhatsAppWebhook } from '../controllers/webhook.controller';
import { validateTwilioSignature } from '../middleware/twilioWebhook';
import { webhookLimiter } from '../middleware/rateLimiter';

const router = Router();

router.post('/whatsapp', webhookLimiter, validateTwilioSignature, handleWhatsAppWebhook);

export default router;
