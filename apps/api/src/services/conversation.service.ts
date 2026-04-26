import bcrypt from 'bcryptjs';
import { prisma } from '../config/prisma';
import { env } from '../config/env';
import { ConversationState, ConversationContext } from '../types';
import { normalizePhone, formatCurrency } from '../utils/format';
import { templates } from './message.templates';
import * as banking from './banking.service';
import { createAccount } from './banking.service';
import { whatsappService } from './whatsapp.service';

const SALT_ROUNDS = 10;
const MAX_PIN_ATTEMPTS = 3;
const SESSION_TTL_MINUTES = 30;

// ─── Helpers ──────────────────────────────────────────────────────────────────

function isValidPin(input: string): boolean {
  return /^\d{4}$/.test(input.trim());
}

function isValidAmount(input: string): { valid: boolean; value: number } {
  const cleaned = input.replace(/[,₦NGN\s]/gi, '').trim();
  const value = parseFloat(cleaned);
  return {
    valid: !isNaN(value) && value >= env.MIN_TRANSFER_AMOUNT,
    value,
  };
}

async function getOrCreateConversationState(userId: string) {
  let state = await prisma.conversationState.findUnique({ where: { userId } });

  if (!state) {
    state = await prisma.conversationState.create({
      data: { userId, state: 'IDLE', context: {}, attempts: 0 },
    });
  }

  // Expire stale sessions
  if (state.expiresAt && state.expiresAt < new Date()) {
    state = await prisma.conversationState.update({
      where: { userId },
      data: {
        state: 'IDLE',
        context: {},
        attempts: 0,
        expiresAt: null,
      },
    });
  }

  return state;
}

async function setState(
  userId: string,
  state: ConversationState,
  context: ConversationContext = {},
  attempts = 0,
) {
  const expiresAt = new Date(Date.now() + SESSION_TTL_MINUTES * 60 * 1000);
  await prisma.conversationState.upsert({
    where: { userId },
    create: { userId, state, context: context as object, attempts, expiresAt },
    update: { state, context: context as object, attempts, expiresAt },
  });
}

async function resetToMenu(userId: string) {
  await setState(userId, 'MAIN_MENU', {});
}

// ─── Registration Flow ────────────────────────────────────────────────────────

async function handleRegistrationName(userId: string, name: string): Promise<string> {
  const trimmed = name.trim();
  if (trimmed.length < 2 || trimmed.length > 80) {
    return `❌ Please enter a valid name (2–80 characters).`;
  }
  await prisma.user.update({ where: { id: userId }, data: { name: trimmed } });
  await setState(userId, 'AWAITING_REGISTER_PIN', {});
  return templates.askForPin(2);
}

async function handleRegistrationPin(userId: string, input: string): Promise<string> {
  if (!isValidPin(input)) return templates.invalidPin();

  const hash = await bcrypt.hash(input.trim(), SALT_ROUNDS);
  await setState(userId, 'AWAITING_REGISTER_PIN_CONFIRM', { registrationPinHash: hash });
  return templates.confirmPin();
}

async function handleRegistrationPinConfirm(
  userId: string,
  input: string,
  context: ConversationContext,
): Promise<string> {
  if (!isValidPin(input)) return templates.invalidPin();

  const match = await bcrypt.compare(input.trim(), context.registrationPinHash ?? '');
  if (!match) {
    await setState(userId, 'AWAITING_REGISTER_PIN', {});
    return templates.pinMismatch();
  }

  const { accountNumber } = await createAccount(userId);
  await prisma.user.update({
    where: { id: userId },
    data: { pinHash: context.registrationPinHash, status: 'ACTIVE' },
  });
  await resetToMenu(userId);

  const user = await prisma.user.findUnique({ where: { id: userId } });
  return templates.registrationSuccess(user?.name ?? 'User', accountNumber, formatCurrency(0));
}

// ─── Balance Flow ─────────────────────────────────────────────────────────────

async function handleBalancePin(userId: string, input: string, attempts: number): Promise<string> {
  const user = await prisma.user.findUnique({
    where: { id: userId },
    include: { account: true },
  });

  if (!user?.pinHash) return templates.invalidPin();

  const match = await bcrypt.compare(input.trim(), user.pinHash);
  if (!match) {
    const remaining = MAX_PIN_ATTEMPTS - attempts - 1;
    if (remaining <= 0) {
      await prisma.user.update({ where: { id: userId }, data: { status: 'BLOCKED' } });
      await setState(userId, 'IDLE', {});
      return templates.wrongPin(0);
    }
    await setState(userId, 'AWAITING_BALANCE_PIN', {}, attempts + 1);
    return templates.wrongPin(remaining);
  }

  await resetToMenu(userId);
  const balance = user.account?.balance ?? 0;
  return templates.balance(user.name ?? 'User', user.account?.accountNumber ?? '0000000000', formatCurrency(balance));
}

// ─── Transfer Flow ────────────────────────────────────────────────────────────

async function handleTransferRecipient(userId: string, phone: string): Promise<string> {
  const normalized = normalizePhone(phone.trim());
  const currentUser = await prisma.user.findUnique({ where: { id: userId } });

  if (!currentUser) return templates.invalidOption();
  if (normalizePhone(currentUser.phone) === normalized) return templates.cannotSendToSelf();

  const recipient = await prisma.user.findFirst({
    where: { phone: normalized, status: 'ACTIVE' },
    include: { account: true },
  });

  if (!recipient || !recipient.account) {
    return templates.recipientNotFound(normalized);
  }

  await setState(userId, 'AWAITING_TRANSFER_AMOUNT', {
    recipientPhone: normalized,
    recipientName: recipient.name ?? 'Unknown',
    recipientAccountId: recipient.account.id,
  });

  return templates.confirmRecipient(recipient.name ?? 'Unknown', normalized);
}

async function handleTransferAmount(
  userId: string,
  input: string,
  context: ConversationContext,
): Promise<string> {
  const { valid, value } = isValidAmount(input);
  if (!valid) return templates.invalidAmount();

  const totalDebit = value + env.TRANSFER_FEE;
  const senderAccount = await prisma.account.findUnique({ where: { userId } });
  if (!senderAccount || senderAccount.status !== 'ACTIVE') return templates.accountFrozen();

  if (senderAccount.balance.lessThan(totalDebit)) {
    return templates.insufficientBalance(formatCurrency(senderAccount.balance));
  }

  await setState(userId, 'AWAITING_TRANSFER_PIN', { ...context, transferAmount: value });

  return templates.transferSummary(
    context.recipientName ?? 'Unknown',
    formatCurrency(value),
    formatCurrency(env.TRANSFER_FEE),
    formatCurrency(totalDebit),
  );
}

async function handleTransferPin(
  userId: string,
  input: string,
  context: ConversationContext,
  attempts: number,
): Promise<string> {
  if (!isValidPin(input)) return templates.invalidPin();

  const user = await prisma.user.findUnique({ where: { id: userId } });
  if (!user?.pinHash) return templates.invalidPin();

  const match = await bcrypt.compare(input.trim(), user.pinHash);
  if (!match) {
    const remaining = MAX_PIN_ATTEMPTS - attempts - 1;
    if (remaining <= 0) {
      await prisma.user.update({ where: { id: userId }, data: { status: 'BLOCKED' } });
      await setState(userId, 'IDLE', {});
      return templates.wrongPin(0);
    }
    await setState(userId, 'AWAITING_TRANSFER_PIN', context, attempts + 1);
    return templates.wrongPin(remaining);
  }

  if (!context.recipientAccountId || !context.transferAmount || !context.recipientPhone) {
    await resetToMenu(userId);
    return `❌ Transfer session expired. Please start again.\n\n${templates.mainMenu()}`;
  }

  const receiver = await prisma.user.findFirst({
    where: { account: { id: context.recipientAccountId } },
    include: { account: true },
  });
  if (!receiver) {
    await resetToMenu(userId);
    return templates.recipientNotFound(context.recipientPhone);
  }

  const result = await banking.transfer(userId, receiver.id, context.transferAmount);

  if (!result.success) {
    await resetToMenu(userId);
    if (result.error === 'INSUFFICIENT_BALANCE') {
      const account = await prisma.account.findUnique({ where: { userId } });
      return templates.insufficientBalance(formatCurrency(account?.balance ?? 0));
    }
    if (result.error === 'DAILY_LIMIT') {
      return templates.dailyLimitExceeded(formatCurrency(env.MAX_DAILY_TRANSFER));
    }
    return `❌ Transfer failed. Please try again later.\n\n${templates.mainMenu()}`;
  }

  await resetToMenu(userId);

  // Notify receiver asynchronously (fire and forget)
  const senderName = user?.name ?? 'Someone';
  const amountFormatted = formatCurrency(context.transferAmount);
  void (async () => {
    try {
      const receiverAccount = await prisma.account.findUnique({
        where: { id: context.recipientAccountId! },
      });
      whatsappService.sendMessage(
        `whatsapp:${context.recipientPhone}`,
        templates.transferReceived(
          senderName,
          amountFormatted,
          formatCurrency(receiverAccount?.balance ?? 0),
        ),
      );
    } catch {
      // Non-critical: log silently
    }
  })();

  return templates.transferSuccess(
    context.recipientName ?? 'Unknown',
    amountFormatted,
    result.reference ?? '',
    formatCurrency(result.newBalance ?? 0),
  );
}

// ─── History Flow ─────────────────────────────────────────────────────────────

async function handleHistoryPin(userId: string, input: string, attempts: number): Promise<string> {
  const user = await prisma.user.findUnique({ where: { id: userId } });
  if (!user?.pinHash) return templates.invalidPin();

  const match = await bcrypt.compare(input.trim(), user.pinHash);
  if (!match) {
    const remaining = MAX_PIN_ATTEMPTS - attempts - 1;
    if (remaining <= 0) {
      await prisma.user.update({ where: { id: userId }, data: { status: 'BLOCKED' } });
      await setState(userId, 'IDLE', {});
      return templates.wrongPin(0);
    }
    await setState(userId, 'AWAITING_HISTORY_PIN', {}, attempts + 1);
    return templates.wrongPin(remaining);
  }

  await resetToMenu(userId);
  const txns = await banking.getRecentTransactions(userId, 10);

  const account = await prisma.account.findUnique({ where: { userId } });
  return templates.transactionHistory(
    txns.map((t) => ({
      type: t.type,
      amount: formatCurrency(t.amount),
      description: t.description,
      createdAt: t.createdAt,
      status: t.status,
    })),
  );
}

// ─── Main Entry Point ─────────────────────────────────────────────────────────

export async function processMessage(rawPhone: string, body: string): Promise<string> {
  const phone = normalizePhone(rawPhone);
  const input = body.trim();
  const lower = input.toLowerCase();

  // Global cancel / stop commands
  if (['cancel', 'stop', 'quit', 'exit'].includes(lower)) {
    const user = await prisma.user.findUnique({ where: { phone } });
    if (user) await setState(user.id, 'IDLE', {});
    return templates.operationCancelled();
  }

  // Find or create user
  let user = await prisma.user.findUnique({ where: { phone } });
  if (!user) {
    user = await prisma.user.create({ data: { phone, status: 'PENDING', role: 'USER' } });
  }

  // Blocked / suspended
  if (user.status === 'BLOCKED' || user.status === 'SUSPENDED') {
    return templates.accountFrozen();
  }

  const conv = await getOrCreateConversationState(user.id);
  const ctx = (conv.context ?? {}) as ConversationContext;

  // Global menu command
  if (['menu', 'main', 'back', '0', 'hi', 'hello', 'hey', 'start'].includes(lower)) {
    if (user.status === 'PENDING') {
      await setState(user.id, 'AWAITING_REGISTER_NAME', {});
      return templates.registrationStart();
    }
    await resetToMenu(user.id);
    return templates.welcome(user.name ?? undefined);
  }

  // Pending registration
  if (user.status === 'PENDING') {
    const state = conv.state as ConversationState;
    if (state === 'IDLE' || state === 'MAIN_MENU') {
      await setState(user.id, 'AWAITING_REGISTER_NAME', {});
      return templates.registrationStart();
    }
    if (state === 'AWAITING_REGISTER_NAME') return handleRegistrationName(user.id, input);
    if (state === 'AWAITING_REGISTER_PIN') return handleRegistrationPin(user.id, input);
    if (state === 'AWAITING_REGISTER_PIN_CONFIRM') {
      return handleRegistrationPinConfirm(user.id, input, ctx);
    }
  }

  const state = conv.state as ConversationState;

  switch (state) {
    case 'IDLE':
    case 'MAIN_MENU': {
      if (lower === 'balance') {
        await setState(user.id, 'AWAITING_BALANCE_PIN', {});
        return `🔐 Enter your PIN to view balance:`;
      }
      switch (input) {
        case '1':
          await setState(user.id, 'AWAITING_BALANCE_PIN', {});
          return `🔐 Enter your PIN to view balance:`;
        case '2':
          await setState(user.id, 'AWAITING_TRANSFER_RECIPIENT', {});
          return templates.askTransferRecipient();
        case '3':
        case '4':
          await setState(user.id, 'AWAITING_HISTORY_PIN', {});
          return `🔐 Enter your PIN to view transactions:`;
        case '5':
          return templates.help();
        default:
          return templates.invalidOption();
      }
    }

    case 'AWAITING_REGISTER_NAME':
      return handleRegistrationName(user.id, input);

    case 'AWAITING_REGISTER_PIN':
      return handleRegistrationPin(user.id, input);

    case 'AWAITING_REGISTER_PIN_CONFIRM':
      return handleRegistrationPinConfirm(user.id, input, ctx);

    case 'AWAITING_BALANCE_PIN':
      return handleBalancePin(user.id, input, conv.attempts);

    case 'AWAITING_TRANSFER_RECIPIENT':
      return handleTransferRecipient(user.id, input);

    case 'AWAITING_TRANSFER_AMOUNT':
      return handleTransferAmount(user.id, input, ctx);

    case 'AWAITING_TRANSFER_PIN':
      return handleTransferPin(user.id, input, ctx, conv.attempts);

    case 'AWAITING_HISTORY_PIN':
      return handleHistoryPin(user.id, input, conv.attempts);

    default:
      await resetToMenu(user.id);
      return templates.welcome(user.name ?? undefined);
  }
}
