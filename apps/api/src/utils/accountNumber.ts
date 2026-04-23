import { prisma } from '../config/prisma';

export async function generateAccountNumber(): Promise<string> {
  const max = 10;
  for (let i = 0; i < max; i++) {
    const digits = Array.from({ length: 10 }, () => Math.floor(Math.random() * 10)).join('');
    const accountNumber = `30${digits.slice(0, 8)}`;
    const exists = await prisma.account.findUnique({ where: { accountNumber } });
    if (!exists) return accountNumber;
  }
  throw new Error('Could not generate unique account number after maximum retries');
}
