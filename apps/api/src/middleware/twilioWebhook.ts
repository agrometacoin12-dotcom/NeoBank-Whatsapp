import { Request, Response, NextFunction } from 'express';
import twilio from 'twilio';
import { env } from '../config/env';

export function validateTwilioSignature(req: Request, res: Response, next: NextFunction): void {
  if (env.NODE_ENV !== 'production' || !env.TWILIO_AUTH_TOKEN) {
    next();
    return;
  }

  const signature = req.headers['x-twilio-signature'] as string;
  const url = `${req.protocol}://${req.get('host')}${req.originalUrl}`;

  const isValid = twilio.validateRequest(env.TWILIO_AUTH_TOKEN, signature, url, req.body as Record<string, string>);

  if (!isValid) {
    res.status(403).json({ success: false, error: 'Invalid Twilio signature' });
    return;
  }

  next();
}
