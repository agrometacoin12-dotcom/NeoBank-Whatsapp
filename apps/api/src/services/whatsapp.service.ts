import twilio from 'twilio';
import { env } from '../config/env';

class WhatsAppService {
  private client: twilio.Twilio | null = null;

  private getClient(): twilio.Twilio {
    if (!this.client) {
      if (!env.TWILIO_ACCOUNT_SID || !env.TWILIO_AUTH_TOKEN) {
        throw new Error('Twilio credentials are not configured');
      }
      this.client = twilio(env.TWILIO_ACCOUNT_SID, env.TWILIO_AUTH_TOKEN);
    }
    return this.client;
  }

  async sendMessage(to: string, body: string): Promise<void> {
    if (env.NODE_ENV === 'development' && (!env.TWILIO_ACCOUNT_SID || !env.TWILIO_AUTH_TOKEN)) {
      console.log(`[WhatsApp → ${to}]:\n${body}\n`);
      return;
    }

    const client = this.getClient();
    await client.messages.create({
      from: env.TWILIO_WHATSAPP_NUMBER,
      to,
      body,
    });
  }

  buildTwiMLResponse(message: string): string {
    const escaped = message
      .replace(/&/g, '&amp;')
      .replace(/</g, '&lt;')
      .replace(/>/g, '&gt;');

    return `<?xml version="1.0" encoding="UTF-8"?><Response><Message>${escaped}</Message></Response>`;
  }
}

export const whatsappService = new WhatsAppService();
