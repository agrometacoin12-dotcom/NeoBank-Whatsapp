import request from 'supertest';
import jwt from 'jsonwebtoken';
import { Decimal } from '@prisma/client/runtime/library';
import app from '../app';
import { prismaMock } from '../__mocks__/prisma';

function authHeader() {
  const token = jwt.sign(
    { adminId: 'admin-1', email: 'admin@test.com' },
    process.env.JWT_SECRET as string,
    { expiresIn: '1h' },
  );
  return { Authorization: `Bearer ${token}` };
}

const MOCK_USER = {
  id: 'user-1',
  phone: '+2348012345678',
  name: 'Test User',
  status: 'ACTIVE' as const,
  role: 'USER' as const,
  pinHash: null,
  createdAt: new Date('2024-01-01'),
  updatedAt: new Date('2024-01-01'),
};

const MOCK_ACCOUNT = {
  id: 'account-1',
  userId: 'user-1',
  accountNumber: '3012345678',
  balance: new Decimal(5000),
  dailySpent: new Decimal(0),
  dailyResetAt: new Date(),
  currency: 'NGN',
  status: 'ACTIVE' as const,
  createdAt: new Date('2024-01-01'),
  updatedAt: new Date('2024-01-01'),
};

describe('Admin routes — authentication guard', () => {
  it('returns 401 on all admin routes without token', async () => {
    const routes = [
      { method: 'get', path: '/api/admin/stats' },
      { method: 'get', path: '/api/admin/users' },
      { method: 'get', path: '/api/admin/transactions' },
    ];
    for (const { method, path } of routes) {
      const res = await (request(app) as any)[method](path);
      expect(res.status).toBe(401);
    }
  });
});

describe('GET /api/admin/stats', () => {
  it('returns dashboard stats', async () => {
    prismaMock.user.count.mockResolvedValue(10);
    prismaMock.transaction.count.mockResolvedValue(50);
    prismaMock.transaction.aggregate.mockResolvedValue({
      _sum: { amount: new Decimal(100000) },
      _avg: {},
      _count: {},
      _max: {},
      _min: {},
    } as any);

    const res = await request(app).get('/api/admin/stats').set(authHeader());
    expect(res.status).toBe(200);
    expect(res.body.success).toBe(true);
    expect(res.body.data).toHaveProperty('totalUsers');
    expect(res.body.data).toHaveProperty('totalTransactions');
    expect(res.body.data).toHaveProperty('totalVolume');
  });
});

describe('GET /api/admin/users', () => {
  it('returns paginated users list', async () => {
    prismaMock.user.findMany.mockResolvedValue([MOCK_USER] as any);
    prismaMock.user.count.mockResolvedValue(1);

    const res = await request(app).get('/api/admin/users').set(authHeader());
    expect(res.status).toBe(200);
    expect(res.body.success).toBe(true);
    expect(Array.isArray(res.body.data)).toBe(true);
    expect(res.body.pagination).toMatchObject({ total: 1, page: 1 });
  });
});

describe('GET /api/admin/users/:id', () => {
  it('returns 404 when user not found', async () => {
    prismaMock.user.findUnique.mockResolvedValue(null);
    const res = await request(app).get('/api/admin/users/nonexistent').set(authHeader());
    expect(res.status).toBe(404);
  });

  it('returns user details', async () => {
    prismaMock.user.findUnique.mockResolvedValue({
      ...MOCK_USER,
      account: MOCK_ACCOUNT,
      sentTransactions: [],
    } as any);
    const res = await request(app).get('/api/admin/users/user-1').set(authHeader());
    expect(res.status).toBe(200);
    expect(res.body.data.id).toBe('user-1');
  });
});

describe('PATCH /api/admin/users/:id/status', () => {
  it('returns 400 for invalid status', async () => {
    const res = await request(app)
      .patch('/api/admin/users/user-1/status')
      .set(authHeader())
      .send({ status: 'INVALID' });
    expect(res.status).toBe(400);
  });

  it('returns 404 when user not found', async () => {
    prismaMock.user.findUnique.mockResolvedValue(null);
    const res = await request(app)
      .patch('/api/admin/users/user-1/status')
      .set(authHeader())
      .send({ status: 'SUSPENDED' });
    expect(res.status).toBe(404);
  });

  it('updates user status', async () => {
    prismaMock.user.findUnique.mockResolvedValue(MOCK_USER);
    prismaMock.user.update.mockResolvedValue({ ...MOCK_USER, status: 'SUSPENDED' });
    const res = await request(app)
      .patch('/api/admin/users/user-1/status')
      .set(authHeader())
      .send({ status: 'SUSPENDED' });
    expect(res.status).toBe(200);
    expect(res.body.data.status).toBe('SUSPENDED');
  });
});

describe('POST /api/admin/users/:id/credit', () => {
  it('returns 400 for missing or zero amount', async () => {
    prismaMock.user.findUnique.mockResolvedValue(MOCK_USER);
    const res = await request(app)
      .post('/api/admin/users/user-1/credit')
      .set(authHeader())
      .send({ amount: 0 });
    expect(res.status).toBe(400);
  });

  it('returns 404 when user not found', async () => {
    prismaMock.user.findUnique.mockResolvedValue(null);
    const res = await request(app)
      .post('/api/admin/users/user-1/credit')
      .set(authHeader())
      .send({ amount: 1000 });
    expect(res.status).toBe(404);
  });

  it('credits account and returns new balance', async () => {
    prismaMock.user.findUnique.mockResolvedValue(MOCK_USER);
    prismaMock.account.findUnique.mockResolvedValue(MOCK_ACCOUNT);
    prismaMock.$transaction.mockResolvedValue([
      { ...MOCK_ACCOUNT, balance: new Decimal(6000) },
      {},
    ] as any);

    const res = await request(app)
      .post('/api/admin/users/user-1/credit')
      .set(authHeader())
      .send({ amount: 1000, description: 'Test credit' });
    expect(res.status).toBe(200);
    expect(res.body.success).toBe(true);
  });
});

describe('GET /api/admin/transactions', () => {
  it('returns paginated transaction list', async () => {
    prismaMock.transaction.findMany.mockResolvedValue([]);
    prismaMock.transaction.count.mockResolvedValue(0);

    const res = await request(app).get('/api/admin/transactions').set(authHeader());
    expect(res.status).toBe(200);
    expect(res.body.success).toBe(true);
    expect(res.body.pagination).toMatchObject({ total: 0, page: 1 });
  });
});
