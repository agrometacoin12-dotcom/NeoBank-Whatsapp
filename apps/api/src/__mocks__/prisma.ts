import { PrismaClient } from '@prisma/client';
import { mockDeep } from 'jest-mock-extended';

// Single shared mock instance — reset between tests via jestSetup.ts
export const prismaMock = mockDeep<PrismaClient>();

// Cast to PrismaClient so source modules resolve correct Prisma types via moduleNameMapper
export const prisma = prismaMock as unknown as PrismaClient;
