import fc from 'fast-check';
import { Converter, MAX_AMOUNT } from '../src/modules/converter.js';

describe('Converter.validate', () => {
  // Feature: currency-converter-app, Property 4: Input validation rejects invalid amounts
  it('rejects empty, non-numeric, non-positive, and excessive values', () => {
    const nonNumeric = fc.string({ minLength: 1 }).filter(
      value => Number.isNaN(Number(value)) && value.trim() !== ''
    );
    const invalidAmount = fc.oneof(
      fc.constantFrom('', '   '),
      nonNumeric,
      fc.integer({ max: 0 }).map(String),
      fc.double({ min: 1e12, max: 1e100, noNaN: true, noDefaultInfinity: true }).map(String)
    );

    fc.assert(fc.property(invalidAmount, amount => {
      expect(Converter.validate(amount).valid).toBe(false);
    }), { numRuns: 100 });
  });

  it('accepts positive finite values through the maximum', () => {
    expect(Converter.validate('0.01')).toEqual({ valid: true, value: 0.01 });
    expect(Converter.validate('999999999999')).toEqual({
      valid: true,
      value: 999999999999
    });
  });

  it('uses requirement-specific error messages', () => {
    expect(Converter.validate('abc').message).toMatch(/valid number/i);
    expect(Converter.validate('0').message).toMatch(/positive/i);
    expect(Converter.validate(String(MAX_AMOUNT + 1)).message).toMatch(/cannot exceed/i);
  });
});
