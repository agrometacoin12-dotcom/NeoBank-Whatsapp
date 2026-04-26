import { Decimal } from '@prisma/client/runtime/library';
import { prismaMock } from '../../__mocks__/prisma';
import {
  createAccount,
  getBalance,
  transfer,
  getRecentTransactions,
  creditAccount,
} from '../../services/banking.service';

const BASE_ACCOUNT = {
  id: 'acc-1',
  userId: 'user-1',
  accountNumber: '3012345678',
  balance: new Decimal(10000),
  dailySpent: new Decimal(0),
  dailyResetAt: new Date(),
  currency: 'NGN',
  status: 'ACTIVE' as const,
  createdAt: new Date(),
  updatedAt: new Date(),
};

describe('createAccount', () => {
  it('creates an account and returns account number', async () => {
    prismaMock.account.findUnique.mockResolvedValue(null); // number not taken
    prismaMock.account.create.mockResolvedValue({ ...BASE_ACCOUNT });

    const result = await createAccount('user-1');
    expect(result.accountNumber).toMatch(/^30\d{8}$/);
    expect(prismaMock.account.create).toHaveBeenCalledTimes(1);
  });
});

describe('getBalance', () => {
  it('returns null when account does not exist', async () => {
    prismaMock.account.findUnique.mockResolvedValue(null);
    const balance = await getBalance('nonexistent-user');
    expect(balance).toBeNull();
  });

  it('returns the account balance', async () => {
    prismaMock.account.findUnique.mockResolvedValue({ balance: new Decimal(5000) } as any);
    const balance = await getBalance('user-1');
    expect(balance?.toString()).toBe('5000');
  });
});

describe('transfer', () => {
  const SENDER = { ...BASE_ACCOUNT, id: 'acc-sender', userId: 'user-sender' };
  const RECEIVER = {
    ...BASE_ACCOUNT,
    id: 'acc-receiver',
    userId: 'user-receiver',
    accountNumber: '3087654321',
  };

  it('returns ACCOUNT_FROZEN when sender account is frozen', async () => {
    prismaMock.$transaction.mockImplementation(async (fn: any) => {
      return fn({
        account: {
          findUnique: jest.fn().mockResolvedValue({ ...SENDER, status: 'FROZEN' }),
          update: jest.fn(),
        },
        transaction: { create: jest.fn() },
      });
    });

    const result = await transfer('user-sender', 'user-receiver', 500);
    expect(result.success).toBe(false);
    expect(result.error).toBe('ACCOUNT_FROZEN');
  });

  it('returns RECEIVER_NOT_FOUND when receiver account does not exist', async () => {
    prismaMock.$transaction.mockImplementation(async (fn: any) => {
      const findUnique = jest
        .fn()
        .mockResolvedValueOnce(SENDER)
        .mockResolvedValueOnce(null);
      return fn({
        account: { findUnique, update: jest.fn() },
        transaction: { create: jest.fn() },
      });
    });

    const result = await transfer('user-sender', 'user-receiver', 500);
    expect(result.success).toBe(false);
    expect(result.error).toBe('RECEIVER_NOT_FOUND');
  });

  it('returns INSUFFICIENT_BALANCE when balance too low', async () => {
    prismaMock.$transaction.mockImplementation(async (fn: any) => {
      const findUnique = jest
        .fn()
        .mockResolvedValueOnce({ ...SENDER, balance: new Decimal(5) }) // only 5, need 510 (500 + 10 fee)
        .mockResolvedValueOnce(RECEIVER);
      return fn({
        account: { findUnique, update: jest.fn() },
        transaction: { create: jest.fn() },
      });
    });

    const result = await transfer('user-sender', 'user-receiver', 500);
    expect(result.success).toBe(false);
    expect(result.error).toBe('INSUFFICIENT_BALANCE');
  });

  it('returns DAILY_LIMIT when daily limit exceeded', async () => {
    prismaMock.$transaction.mockImplementation(async (fn: any) => {
      const findUnique = jest
        .fn()
        .mockResolvedValueOnce({ ...SENDER, dailySpent: new Decimal(999999) })
        .mockResolvedValueOnce(RECEIVER);
      return fn({
        account: { findUnique, update: jest.fn() },
        transaction: { create: jest.fn() },
      });
    });

    const result = await transfer('user-sender', 'user-receiver', 500);
    expect(result.success).toBe(false);
    expect(result.error).toBe('DAILY_LIMIT');
  });

  it('returns success with reference on valid transfer', async () => {
    const updatedSender = { ...SENDER, balance: new Decimal(9490) };

    prismaMock.$transaction.mockImplementation(async (fn: any) => {
      const findUnique = jest
        .fn()
        .mockResolvedValueOnce(SENDER)
        .mockResolvedValueOnce(RECEIVER);
      return fn({
        account: {
          findUnique,
          update: jest.fn().mockResolvedValue(updatedSender),
        },
        transaction: { create: jest.fn().mockResolvedValue({}) },
      });
    });

    const result = await transfer('user-sender', 'user-receiver', 500);
    expect(result.success).toBe(true);
    expect(result.reference).toBeDefined();
    expect(result.newBalance?.toString()).toBe('9490');
  });
});

describe('creditAccount', () => {
  it('returns false when user has no account', async () => {
    prismaMock.account.findUnique.mockResolvedValue(null);
    const result = await creditAccount('user-1', 1000);
    expect(result).toBe(false);
  });

  it('credits account and returns true', async () => {
    prismaMock.account.findUnique.mockResolvedValue(BASE_ACCOUNT);
    prismaMock.$transaction.mockResolvedValue([{}, {}] as any);
    const result = await creditAccount('user-1', 1000);
    expect(result).toBe(true);
  });
});

describe('getRecentTransactions', () => {
  it('returns empty array when user has no account', async () => {
    prismaMock.account.findUnique.mockResolvedValue(null);
    const result = await getRecentTransactions('user-1');
    expect(result).toEqual([]);
  });

  it('returns recent transactions', async () => {
    prismaMock.account.findUnique.mockResolvedValue(BASE_ACCOUNT);
    prismaMock.transaction.findMany.mockResolvedValue([
      { type: 'TRANSFER', amount: new Decimal(500), fee: new Decimal(10) } as any,
    ]);
    const result = await getRecentTransactions('user-1');
    expect(result).toHaveLength(1);
  });
});
