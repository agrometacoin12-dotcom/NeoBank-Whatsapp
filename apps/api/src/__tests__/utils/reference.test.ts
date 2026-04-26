import { generateReference } from '../../utils/reference';

describe('generateReference', () => {
  it('starts with NB prefix', () => {
    expect(generateReference()).toMatch(/^NB/);
  });

  it('generates unique references', () => {
    const refs = Array.from({ length: 100 }, () => generateReference());
    const unique = new Set(refs);
    expect(unique.size).toBe(100);
  });

  it('returns only alphanumeric uppercase characters', () => {
    const ref = generateReference();
    expect(ref).toMatch(/^[A-Z0-9]+$/);
  });

  it('has reasonable length (10-20 chars)', () => {
    const ref = generateReference();
    expect(ref.length).toBeGreaterThanOrEqual(10);
    expect(ref.length).toBeLessThanOrEqual(20);
  });
});
