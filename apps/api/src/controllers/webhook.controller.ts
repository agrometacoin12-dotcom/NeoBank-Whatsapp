import { Request, Response } from 'express';
import { processMessage } from '../services/conversation.service';
import { whatsappService } from '../services/whatsapp.service';
import { TwilioWebhookBody } from '../types';

export async function handleWhatsAppWebhook(req: Request, res: Response): Promise<void> {
  const body = req.body as TwilioWebhookBody;

  const from = body.From;
  const messageBody = (body.Body ?? '').trim();

  if (!from || !messageBody) {
    res.status(200).send(whatsappService.buildTwiMLResponse(''));
    return;
  }

  try {
    const responseText = await processMessage(from, messageBody);
    res.type('text/xml').status(200).send(whatsappService.buildTwiMLResponse(responseText));
  } catch (err) {
    console.error('Webhook processing error:', err);
    const errorMsg = 'Sorry, something went wrong. Please try again or type *menu* to restart.';
    res.type('text/xml').status(200).send(whatsappService.buildTwiMLResponse(errorMsg));
  }
}
