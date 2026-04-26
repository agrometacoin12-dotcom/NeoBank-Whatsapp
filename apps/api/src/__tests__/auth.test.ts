import request from 'supertest';
import bcrypt from 'bcryptjs';
import jwt from 'jsonwebtoken';
import app from '../app';
import { prismaMock } from '../__mocks__/prisma';

const ADMIN_RECORD = {
  id: 'admin-1',
  email: 'admin@test.com',
  name: 'Test Admin',
  createdAt: new Date('2024-01-01'),
  updatedAt: new Date('2024-01-01'),
};

function makeToken(payload: object = { adminId: 'admin-1', email: 'admin@test.com' }) {
  return jwt.sign(payload, process.env.JWT_SECRET as string, { expiresIn: '1h' });
}

describe('POST /api/auth/login', () => {
  it('returns 400 when email is missing', async () => {
    const res = await request(app).post('/api/auth/login').send({ password: 'pass' });
    expect(res.status).toBe(400);
    expect(res.body.success).toBe(false);
  });

  it('returns 400 when password is missing', async () => {
    const res = await request(app).post('/api/auth/login').send({ email: 'a@b.com' });
    expect(res.status).toBe(400);
    expect(res.body.success).toBe(false);
  });

  it('returns 401 when admin not found', async () => {
    prismaMock.adminUser.findUnique.mockResolvedValue(null);
    const res = await request(app)
      .post('/api/auth/login')
      .send({ email: 'nobody@test.com', password: 'anypass' });
    expect(res.status).toBe(401);
    expect(res.body.success).toBe(false);
  });

  it('returns 401 when password is wrong', async () => {
    const password = await bcrypt.hash('correct-password', 10);
    prismaMock.adminUser.findUnique.mockResolvedValue({ ...ADMIN_RECORD, password });
    const res = await request(app)
      .post('/api/auth/login')
      .send({ email: 'admin@test.com', password: 'wrong-password' });
    expect(res.status).toBe(401);
    expect(res.body.success).toBe(false);
  });

  it('returns 200 with JWT token on valid credentials', async () => {
    const password = await bcrypt.hash('correct-password', 10);
    prismaMock.adminUser.findUnique.mockResolvedValue({ ...ADMIN_RECORD, password });
    const res = await request(app)
      .post('/api/auth/login')
      .send({ email: 'admin@test.com', password: 'correct-password' });
    expect(res.status).toBe(200);
    expect(res.body.success).toBe(true);
    expect(res.body.data.token).toBeDefined();
    expect(res.body.data.name).toBe('Test Admin');
    expect(res.body.data.email).toBe('admin@test.com');
  });
});

describe('GET /api/auth/profile', () => {
  it('returns 401 with no token', async () => {
    const res = await request(app).get('/api/auth/profile');
    expect(res.status).toBe(401);
  });

  it('returns 401 with invalid token', async () => {
    const res = await request(app)
      .get('/api/auth/profile')
      .set('Authorization', 'Bearer invalid.token.here');
    expect(res.status).toBe(401);
  });

  it('returns 200 with valid token', async () => {
    const token = makeToken();
    prismaMock.adminUser.findUnique.mockResolvedValue({
      ...ADMIN_RECORD,
      password: 'hashed',
    });
    const res = await request(app)
      .get('/api/auth/profile')
      .set('Authorization', `Bearer ${token}`);
    expect(res.status).toBe(200);
    expect(res.body.success).toBe(true);
  });
});
