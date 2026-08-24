import fc from 'fast-check';
import { CURRENCIES } from '../src/currencies.js';

describe('CURRENCIES', () => {
  // Feature: currency-converter-app, Property 2: Currency list completeness and structure
  it('contains at least 160 well-formed, unique currency entries', () => {
    expect(CURRENCIES.length).toBeGreaterThanOrEqual(160);
    expect(new Set(CURRENCIES.map(currency => currency.code)).size).toBe(CURRENCIES.length);

    fc.assert(fc.property(
      fc.constantFrom(...CURRENCIES),
      currency => {
        expect(currency.code).toMatch(/^[A-Z]{3}$/);
        expect(currency.name.trim()).not.toBe('');
        expect(typeof currency.flag).toBe('string');
      }
    ), { numRuns: 100 });
  });
});
