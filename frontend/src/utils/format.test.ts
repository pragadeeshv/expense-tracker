import { formatCurrency, formatDate } from './format';

describe('formatCurrency', () => {
  it('formats INR with rupee symbol', () => {
    expect(formatCurrency(1500)).toMatch(/1,?500/);
    expect(formatCurrency(1500)).toMatch(/₹|INR/);
  });
});

describe('formatDate', () => {
  it('formats ISO date strings', () => {
    const formatted = formatDate('2026-01-15T10:00:00.000Z');
    expect(formatted).toBeTruthy();
    expect(formatted).not.toBe('2026-01-15T10:00:00.000Z');
  });
});