import { Decimal } from '@prisma/client/runtime/library';
import { prisma } from '../config/prisma';
import { env } from '../config/env';
import { generateAccountNumber } from '../utils/accountNumber';
import { generateReference } from '../utils/reference';
import { TransactionType } from '../types';

export async function createAccount(userId: string): Promise<{ accountNumber: string }> {
  const accountNumber = await generateAccountNumber();
  await prisma.account.create({
    data: { userId, accountNumber, currency: env.CURRENCY },
  });
  return { accountNumber };
}

export async function getBalance(userId: string): Promise<Decimal | null> {
  const account = await prisma.account.findUnique({
    where: { userId },
    select: { balance: true },
  });
  return account?.balance ?? null;
}

interface TransferResult {
  success: boolean;
  error?: 'INSUFFICIENT_BALANCE' | 'DAILY_LIMIT' | 'ACCOUNT_FROZEN' | 'RECEIVER_NOT_FOUND';
  reference?: string;
  newBalance?: Decimal;
}

export async function transfer(
  senderId: string,
  receiverId: string,
  amount: number,
): Promise<TransferResult> {
  const fee = env.TRANSFER_FEE;
  const totalDebit = amount + fee;

  return prisma.$transaction(async (tx) => {
    const senderAccount = await tx.account.findUnique({
      where: { userId: senderId },
    });

    if (!senderAccount || senderAccount.status !== 'ACTIVE') {
      return { success: false, error: 'ACCOUNT_FROZEN' as const };
    }

    const receiverAccount = await tx.account.findUnique({
      where: { userId: receiverId },
    });

    if (!receiverAccount || receiverAccount.status !== 'ACTIVE') {
      return { success: false, error: 'RECEIVER_NOT_FOUND' as const };
    }

    if (senderAccount.balance.lessThan(totalDebit)) {
      return { success: false, error: 'INSUFFICIENT_BALANCE' as const };
    }

    // Reset daily spent if it's a new day
    const now = new Date();
    const dailyResetAt = new Date(senderAccount.dailyResetAt);
    const isNewDay =
      now.getUTCFullYear() !== dailyResetAt.getUTCFullYear() ||
      now.getUTCMonth() !== dailyResetAt.getUTCMonth() ||
      now.getUTCDate() !== dailyResetAt.getUTCDate();

    const currentDailySpent = isNewDay ? new Decimal(0) : senderAccount.dailySpent;

    if (currentDailySpent.plus(amount).greaterThan(env.MAX_DAILY_TRANSFER)) {
      return { success: false, error: 'DAILY_LIMIT' as const };
    }

    const reference = generateReference();

    const [updatedSender] = await Promise.all([
      tx.account.update({
        where: { id: senderAccount.id },
        data: {
          balance: { decrement: totalDebit },
          dailySpent: isNewDay ? amount : { increment: amount },
          dailyResetAt: isNewDay ? now : undefined,
        },
      }),
      tx.account.update({
        where: { id: receiverAccount.id },
        data: { balance: { increment: amount } },
      }),
      tx.transaction.create({
        data: {
          reference,
          fromAccountId: senderAccount.id,
          toAccountId: receiverAccount.id,
          senderId,
          receiverId,
          amount,
          fee,
          type: TransactionType.TRANSFER,
          status: 'COMPLETED',
          description: `Transfer to ${receiverAccount.accountNumber}`,
        },
      }),
    ]);

    return { success: true, reference, newBalance: updatedSender.balance };
  });
}

export async function getRecentTransactions(userId: string, limit = 10) {
  const account = await prisma.account.findUnique({ where: { userId } });
  if (!account) return [];

  return prisma.transaction.findMany({
    where: {
      OR: [{ fromAccountId: account.id }, { toAccountId: account.id }],
    },
    orderBy: { createdAt: 'desc' },
    take: limit,
    select: {
      type: true,
      amount: true,
      fee: true,
      status: true,
      description: true,
      reference: true,
      createdAt: true,
      fromAccountId: true,
      toAccountId: true,
    },
  });
}

export async function creditAccount(userId: string, amount: number, description = 'Credit'): Promise<boolean> {
  const account = await prisma.account.findUnique({ where: { userId } });
  if (!account) return false;

  await prisma.$transaction([
    prisma.account.update({
      where: { id: account.id },
      data: { balance: { increment: amount } },
    }),
    prisma.transaction.create({
      data: {
        reference: generateReference(),
        toAccountId: account.id,
        receiverId: userId,
        amount,
        fee: 0,
        type: TransactionType.DEPOSIT,
        status: 'COMPLETED',
        description,
      },
    }),
  ]);

  return true;
}
