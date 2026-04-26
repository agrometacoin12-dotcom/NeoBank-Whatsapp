import app from './app';
import { env } from './config/env';
import { prisma } from './config/prisma';

// ─── Graceful Shutdown ────────────────────────────────────────────────────────
async function shutdown() {
  console.log('Shutting down gracefully...');
  await prisma.$disconnect();
  process.exit(0);
}
process.on('SIGTERM', shutdown);
process.on('SIGINT', shutdown);

// ─── Bootstrap ────────────────────────────────────────────────────────────────
async function main() {
  try {
    await prisma.$connect();
    console.log('✅  Database connected');

    app.listen(env.PORT, () => {
      console.log(`🚀  ${env.APP_NAME} API running on port ${env.PORT} [${env.NODE_ENV}]`);
    });
  } catch (err) {
    console.error('Failed to start server:', err);
    process.exit(1);
  }
}

main();
