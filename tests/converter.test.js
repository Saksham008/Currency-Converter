import fc from 'fast-check';
import { Converter } from '../src/modules/converter.js';

describe('Converter', () => {
  // Feature: currency-converter-app, Property 1: Conversion arithmetic precision
  it('computes USD-pivot conversions to four decimal places', () => {
    fc.assert(fc.property(
      fc.double({ min: 0.01, max: 1e9, noNaN: true, noDefaultInfinity: true }),
      fc.double({ min: 0.01, max: 1e6, noNaN: true, noDefaultInfinity: true }),
      fc.double({ min: 0.01, max: 1e6, noNaN: true, noDefaultInfinity: true }),
      (amount, fromRate, toRate) => {
        const expected = parseFloat((amount * (toRate / fromRate)).toFixed(4));
        expect(Converter.compute(amount, fromRate, toRate)).toBe(expected);
      }
    ), { numRuns: 100 });
  });

  it('returns a complete successful conversion', () => {
    expect(Converter.convert('100', 'USD', 'EUR', { USD: 1, EUR: 0.92 })).toEqual({
      success: true,
      result: 92,
      rate: 0.92
    });
  });

  it('returns validation and missing-rate failures', () => {
    expect(Converter.convert('', 'USD', 'EUR', { USD: 1, EUR: 1 }).success).toBe(false);
    expect(Converter.convert('10', 'USD', 'EUR', null).success).toBe(false);
    expect(Converter.convert('10', 'USD', 'EUR', { USD: 1 }).success).toBe(false);
  });
});
