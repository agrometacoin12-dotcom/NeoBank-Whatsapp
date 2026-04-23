import { Request, Response } from 'express';
import bcrypt from 'bcryptjs';
import jwt from 'jsonwebtoken';
import { prisma } from '../config/prisma';
import { env } from '../config/env';
import { ApiResponse } from '../types';

export async function adminLogin(req: Request, res: Response): Promise<void> {
  const { email, password } = req.body as { email?: string; password?: string };

  if (!email || !password) {
    const resp: ApiResponse = { success: false, error: 'Email and password are required' };
    res.status(400).json(resp);
    return;
  }

  const admin = await prisma.adminUser.findUnique({ where: { email: email.toLowerCase() } });
  if (!admin) {
    // Constant-time to prevent timing attacks
    await bcrypt.compare(password, '$2a$10$invalidhashforconstanttimecheck.ok');
    const resp: ApiResponse = { success: false, error: 'Invalid credentials' };
    res.status(401).json(resp);
    return;
  }

  const valid = await bcrypt.compare(password, admin.password);
  if (!valid) {
    const resp: ApiResponse = { success: false, error: 'Invalid credentials' };
    res.status(401).json(resp);
    return;
  }

  const token = jwt.sign(
    { adminId: admin.id, email: admin.email },
    env.JWT_SECRET,
    { expiresIn: env.JWT_EXPIRES_IN } as jwt.SignOptions,
  );

  const resp: ApiResponse<{ token: string; name: string; email: string }> = {
    success: true,
    data: { token, name: admin.name, email: admin.email },
  };
  res.json(resp);
}

export async function getProfile(req: Request, res: Response): Promise<void> {
  const admin = (req as import('../types').AuthRequest).admin!;
  const record = await prisma.adminUser.findUnique({
    where: { id: admin.adminId },
    select: { id: true, email: true, name: true, createdAt: true },
  });
  res.json({ success: true, data: record });
}
