import { normalizePhone, formatPhone, formatDate } from '../../utils/format';

describe('normalizePhone', () => {
  it('strips whatsapp: prefix', () => {
    expect(normalizePhone('whatsapp:+2348012345678')).toBe('+2348012345678');
  });

  it('strips spaces, hyphens, and parentheses', () => {
    expect(normalizePhone('+1 (234) 567-8900')).toBe('+12345678900');
  });

  it('leaves clean numbers unchanged', () => {
    expect(normalizePhone('+2348012345678')).toBe('+2348012345678');
  });
});

describe('formatPhone', () => {
  it('masks middle digits for privacy', () => {
    const result = formatPhone('+2348012345678');
    expect(result).toMatch(/^\+234\*{4}5678$/);
  });

  it('returns short numbers unchanged', () => {
    expect(formatPhone('123')).toBe('123');
  });
});

describe('formatDate', () => {
  it('returns a non-empty string for a valid date', () => {
    const result = formatDate(new Date('2024-01-15T10:30:00Z'));
    expect(typeof result).toBe('string');
    expect(result.length).toBeGreaterThan(0);
  });

  it('accepts date strings', () => {
    const result = formatDate('2024-06-01T00:00:00Z');
    expect(typeof result).toBe('string');
  });
});
