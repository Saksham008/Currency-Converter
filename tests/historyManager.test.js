import fc from 'fast-check';
import { HistoryManager } from '../src/modules/historyManager.js';

const recordArbitrary = fc.record({
  id: fc.uuid(),
  amount: fc.double({ min: 0.01, max: 1e9, noNaN: true, noDefaultInfinity: true }),
  from: fc.constantFrom('USD', 'EUR', 'GBP'),
  to: fc.constantFrom('JPY', 'CAD', 'INR'),
  result: fc.double({ min: 0.01, max: 1e12, noNaN: true, noDefaultInfinity: true }),
  rate: fc.double({ min: 0.000001, max: 1e6, noNaN: true, noDefaultInfinity: true }),
  timestamp: fc.date({ noInvalidDate: true }).map(date => date.toISOString())
});

describe('HistoryManager', () => {
  beforeEach(() => localStorage.clear());

  // Feature: currency-converter-app, Property 9: History localStorage round-trip
  it('round-trips persisted history', () => {
    fc.assert(fc.property(fc.array(recordArbitrary, { maxLength: 20 }), records => {
      HistoryManager.persist(records);
      expect(HistoryManager.load()).toEqual(records);
    }), { numRuns: 100 });
  });

  // Feature: currency-converter-app, Property 7: History append round-trip
  it('prepends an added record', () => {
    fc.assert(fc.property(recordArbitrary, record => {
      localStorage.clear();
      HistoryManager.add(record);
      expect(HistoryManager.getAll()[0]).toEqual(record);
    }), { numRuns: 100 });
  });

  // Feature: currency-converter-app, Property 8: History display order and cap
  it('returns at most 50 records in newest-added order', () => {
    fc.assert(fc.property(
      fc.array(recordArbitrary, { minLength: 1, maxLength: 75 }),
      records => {
        localStorage.clear();
        records.forEach(record => HistoryManager.add(record));
        expect(HistoryManager.getAll()).toEqual([...records].reverse().slice(0, 50));
      }
    ), { numRuns: 20 });
  });

  // Feature: currency-converter-app, Property 10: Clear history produces empty store
  it('clears every populated history', () => {
    fc.assert(fc.property(fc.array(recordArbitrary, { minLength: 1, maxLength: 10 }), records => {
      HistoryManager.persist(records);
      expect(HistoryManager.clear()).toEqual([]);
      expect(HistoryManager.getAll()).toEqual([]);
    }), { numRuns: 100 });
  });

  // Feature: currency-converter-app, Property 11: History capacity invariant
  it('stores at most 100 records and discards the oldest', () => {
    const records = Array.from({ length: 120 }, (_, index) => ({
      id: String(index),
      amount: index + 1,
      from: 'USD',
      to: 'EUR',
      result: index,
      rate: 1,
      timestamp: new Date(2026, 0, index + 1).toISOString()
    }));
    records.forEach(record => HistoryManager.add(record));
    const stored = HistoryManager.load();
    expect(stored).toHaveLength(100);
    expect(stored[0].id).toBe('119');
    expect(stored.at(-1).id).toBe('20');
  });

  it('returns an empty list for missing or corrupt storage', () => {
    expect(HistoryManager.load()).toEqual([]);
    localStorage.setItem('cc_history', '{bad json');
    expect(HistoryManager.load()).toEqual([]);
    localStorage.setItem('cc_history', '{}');
    expect(HistoryManager.load()).toEqual([]);
  });

  it('discards tampered records that fail the stored schema', () => {
    localStorage.setItem('cc_history', JSON.stringify([
      {
        id: '<img src=x onerror=alert(1)>',
        amount: 'not-a-number',
        from: '<script>',
        to: 'EUR',
        result: 10,
        rate: 1,
        timestamp: 'invalid'
      }
    ]));
    expect(HistoryManager.load()).toEqual([]);
  });
});
