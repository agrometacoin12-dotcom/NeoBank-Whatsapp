import { env } from '../config/env';

export function formatCurrency(amount: number | string | { toString(): string }): string {
  const num = typeof amount === 'number' ? amount : parseFloat(amount.toString());
  return `${env.CURRENCY_SYMBOL}${num.toLocaleString('en-NG', {
    minimumFractionDigits: 2,
    maximumFractionDigits: 2,
  })}`;
}

export function normalizePhone(raw: string): string {
  // Strip WhatsApp prefix, spaces, hyphens, parentheses
  return raw.replace(/^whatsapp:/i, '').replace(/[\s\-()]/g, '');
}

export function formatPhone(phone: string): string {
  // Mask middle digits for privacy: +234 xxx xxxx xxx -> +234***567
  if (phone.length <= 6) return phone;
  return `${phone.slice(0, 4)}****${phone.slice(-4)}`;
}

export function formatDate(date: Date | string): string {
  return new Date(date).toLocaleString('en-NG', {
    year: 'numeric',
    month: 'short',
    day: '2-digit',
    hour: '2-digit',
    minute: '2-digit',
  });
}
