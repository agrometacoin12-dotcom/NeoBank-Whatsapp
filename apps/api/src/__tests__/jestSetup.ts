import { mockReset } from 'jest-mock-extended';
import { prismaMock } from '../__mocks__/prisma';

// Reset all mock state between tests for isolation
beforeEach(() => {
  mockReset(prismaMock);
});
