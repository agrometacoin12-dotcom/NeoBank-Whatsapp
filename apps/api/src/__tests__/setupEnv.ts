// Runs before any test file is loaded — sets required env vars so env.ts validation passes
process.env.NODE_ENV = 'test';
process.env.DATABASE_URL = 'postgresql://test:test@localhost:5432/neobank_test';
process.env.JWT_SECRET = 'test-jwt-secret-that-is-at-least-thirty-two-characters-long';
process.env.JWT_EXPIRES_IN = '1h';
process.env.ADMIN_EMAIL = 'admin@test.com';
process.env.ADMIN_PASSWORD = 'TestPassword123!';
process.env.PORT = '3099';
process.env.APP_NAME = 'NeoBank';
process.env.CURRENCY = 'NGN';
process.env.CURRENCY_SYMBOL = '₦';
process.env.MIN_TRANSFER_AMOUNT = '100';
process.env.MAX_DAILY_TRANSFER = '1000000';
process.env.TRANSFER_FEE = '10';
process.env.FRONTEND_URL = 'http://localhost:3000';
