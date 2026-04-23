import { Request, Response } from 'express';
import { prisma } from '../config/prisma';
import { env } from '../config/env';
import { formatCurrency } from '../utils/format';
import { creditAccount } from '../services/banking.service';
import { ApiResponse, PaginationQuery } from '../types';

function parsePagination(query: PaginationQuery) {
  const page = Math.max(1, parseInt(query.page ?? '1', 10));
  const limit = Math.min(100, Math.max(1, parseInt(query.limit ?? '20', 10)));
  return { page, limit, skip: (page - 1) * limit };
}

// ─── Stats ────────────────────────────────────────────────────────────────────

export async function getStats(_req: Request, res: Response): Promise<void> {
  const today = new Date();
  today.setHours(0, 0, 0, 0);

  const [
    totalUsers,
    activeUsers,
    totalTransactions,
    todayTransactions,
    volumeAgg,
    todayVolumeAgg,
  ] = await Promise.all([
    prisma.user.count({ where: { role: 'USER' } }),
    prisma.user.count({ where: { role: 'USER', status: 'ACTIVE' } }),
    prisma.transaction.count(),
    prisma.transaction.count({ where: { createdAt: { gte: today } } }),
    prisma.transaction.aggregate({
      where: { status: 'COMPLETED', type: 'TRANSFER' },
      _sum: { amount: true },
    }),
    prisma.transaction.aggregate({
      where: { status: 'COMPLETED', type: 'TRANSFER', createdAt: { gte: today } },
      _sum: { amount: true },
    }),
  ]);

  const resp: ApiResponse = {
    success: true,
    data: {
      totalUsers,
      activeUsers,
      totalTransactions,
      todayTransactions,
      totalVolume: formatCurrency(volumeAgg._sum.amount ?? 0),
      todayVolume: formatCurrency(todayVolumeAgg._sum.amount ?? 0),
      currency: env.CURRENCY,
    },
  };
  res.json(resp);
}

// ─── Users ────────────────────────────────────────────────────────────────────

export async function listUsers(req: Request, res: Response): Promise<void> {
  const { page, limit, skip } = parsePagination(req.query as PaginationQuery);
  const { search } = req.query as { search?: string };

  const where = search
    ? {
        OR: [
          { phone: { contains: search } },
          { name: { contains: search, mode: 'insensitive' as const } },
        ],
        role: 'USER' as const,
      }
    : { role: 'USER' as const };

  const [users, total] = await Promise.all([
    prisma.user.findMany({
      where,
      skip,
      take: limit,
      orderBy: { createdAt: 'desc' },
      select: {
        id: true,
        phone: true,
        name: true,
        status: true,
        createdAt: true,
        account: {
          select: { accountNumber: true, balance: true, currency: true, status: true },
        },
      },
    }),
    prisma.user.count({ where }),
  ]);

  const resp: ApiResponse = {
    success: true,
    data: users,
    pagination: { total, page, limit, pages: Math.ceil(total / limit) },
  };
  res.json(resp);
}

export async function getUser(req: Request, res: Response): Promise<void> {
  const { id } = req.params;
  const user = await prisma.user.findUnique({
    where: { id },
    include: {
      account: true,
      sentTransactions: {
        take: 10,
        orderBy: { createdAt: 'desc' },
      },
    },
  });

  if (!user) {
    res.status(404).json({ success: false, error: 'User not found' });
    return;
  }
  res.json({ success: true, data: user });
}

export async function updateUserStatus(req: Request, res: Response): Promise<void> {
  const { id } = req.params;
  const { status } = req.body as { status?: string };

  const allowed = ['ACTIVE', 'SUSPENDED', 'BLOCKED'];
  if (!status || !allowed.includes(status)) {
    res.status(400).json({ success: false, error: `Status must be one of: ${allowed.join(', ')}` });
    return;
  }

  const user = await prisma.user.findUnique({ where: { id } });
  if (!user) {
    res.status(404).json({ success: false, error: 'User not found' });
    return;
  }

  const updated = await prisma.user.update({
    where: { id },
    data: { status: status as 'ACTIVE' | 'SUSPENDED' | 'BLOCKED' },
    select: { id: true, phone: true, name: true, status: true },
  });
  res.json({ success: true, data: updated });
}

export async function creditUserAccount(req: Request, res: Response): Promise<void> {
  const { id } = req.params;
  const { amount, description } = req.body as { amount?: number; description?: string };

  if (!amount || typeof amount !== 'number' || amount <= 0) {
    res.status(400).json({ success: false, error: 'A positive amount is required' });
    return;
  }

  const user = await prisma.user.findUnique({ where: { id } });
  if (!user) {
    res.status(404).json({ success: false, error: 'User not found' });
    return;
  }

  const ok = await creditAccount(id, amount, description ?? 'Admin credit');
  if (!ok) {
    res.status(400).json({ success: false, error: 'No account found for this user' });
    return;
  }

  const account = await prisma.account.findUnique({ where: { userId: id } });
  res.json({
    success: true,
    message: `${formatCurrency(amount)} credited successfully`,
    data: { newBalance: formatCurrency(account?.balance ?? 0) },
  });
}

// ─── Transactions ─────────────────────────────────────────────────────────────

export async function listTransactions(req: Request, res: Response): Promise<void> {
  const { page, limit, skip } = parsePagination(req.query as PaginationQuery);
  const { status, type, userId } = req.query as { status?: string; type?: string; userId?: string };

  const where: Record<string, unknown> = {};
  if (status) where.status = status;
  if (type) where.type = type;
  if (userId) where.OR = [{ senderId: userId }, { receiverId: userId }];

  const [transactions, total] = await Promise.all([
    prisma.transaction.findMany({
      where,
      skip,
      take: limit,
      orderBy: { createdAt: 'desc' },
      include: {
        sender: { select: { id: true, name: true, phone: true } },
        receiver: { select: { id: true, name: true, phone: true } },
      },
    }),
    prisma.transaction.count({ where }),
  ]);

  const resp: ApiResponse = {
    success: true,
    data: transactions,
    pagination: { total, page, limit, pages: Math.ceil(total / limit) },
  };
  res.json(resp);
}
