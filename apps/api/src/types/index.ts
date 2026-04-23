import { Request } from 'express';
import { UserStatus, Role, AccountStatus, TransactionType, TransactionStatus } from '@prisma/client';

export { UserStatus, Role, AccountStatus, TransactionType, TransactionStatus };

export interface JwtPayload {
  adminId: string;
  email: string;
  iat?: number;
  exp?: number;
}

export interface AuthRequest extends Request {
  admin?: JwtPayload;
}

export interface TwilioWebhookBody {
  MessageSid: string;
  From: string;
  To: string;
  Body: string;
  NumMedia?: string;
  ProfileName?: string;
  WaId?: string;
}

export type ConversationState =
  | 'IDLE'
  | 'AWAITING_REGISTER_NAME'
  | 'AWAITING_REGISTER_PIN'
  | 'AWAITING_REGISTER_PIN_CONFIRM'
  | 'MAIN_MENU'
  | 'AWAITING_BALANCE_PIN'
  | 'AWAITING_TRANSFER_RECIPIENT'
  | 'AWAITING_TRANSFER_AMOUNT'
  | 'AWAITING_TRANSFER_PIN'
  | 'AWAITING_HISTORY_PIN';

export interface ConversationContext {
  registrationPinHash?: string;
  recipientPhone?: string;
  recipientName?: string;
  recipientAccountId?: string;
  transferAmount?: number;
}

export interface PaginationQuery {
  page?: string;
  limit?: string;
  search?: string;
}

export interface ApiResponse<T = unknown> {
  success: boolean;
  data?: T;
  error?: string;
  message?: string;
  pagination?: {
    total: number;
    page: number;
    limit: number;
    pages: number;
  };
}
