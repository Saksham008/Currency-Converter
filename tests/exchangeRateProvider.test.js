import fc from 'fast-check';
import {
  ExchangeRateProvider,
  formatTimestamp
} from '../src/modules/exchangeRateProvider.js';

const cache = (overrides = {}) => ({
  base: 'USD',
  rates: { USD: 1, EUR: 0.9 },
  cachedAt: Date.now(),
  lastUpdated: '2026-08-24T00:00:00.000Z',
  ...overrides
});

describe('ExchangeRateProvider', () => {
  beforeEach(() => {
    localStorage.clear();
    ExchangeRateProvider._rates = null;
    ExchangeRateProvider._lastUpdated = null;
    ExchangeRateProvider._staleCacheFlag = false;
    ExchangeRateProvider._noRatesFlag = false;
    vi.restoreAllMocks();
  });

  // Feature: currency-converter-app, Property 5: Cache validity is determined solely by age
  it('determines cache validity solely from its age', () => {
    fc.assert(fc.property(
      fc.integer({ min: -2_000_000_000, max: 2_000_000_000 }),
      fc.integer({ min: -2_000_000_000, max: 2_000_000_000 }),
      (cachedAt, now) => {
        expect(ExchangeRateProvider.isCacheValid(cachedAt, now))
          .toBe((now - cachedAt) < 3_600_000);
      }
    ), { numRuns: 100 });
  });

  // Feature: currency-converter-app, Property 6: Timestamp formatting
  it('formats valid timestamps into a local date containing the year', () => {
    fc.assert(fc.property(fc.date({ min: new Date('2000-01-01'), max: new Date('2099-12-31'), noInvalidDate: true }), date => {
      const formatted = formatTimestamp(date.toISOString());
      expect(formatted).not.toContain('Invalid Date');
      expect(formatted).toContain(String(date.getFullYear()));
    }), { numRuns: 100 });
    expect(formatTimestamp(null)).toBe('Unknown');
    expect(formatTimestamp('not-a-date')).toBe('Unknown');
  });

  it('uses a fresh cache without fetching', async () => {
    localStorage.setItem('er_cache', JSON.stringify(cache()));
    const fetchSpy = vi.fn();
    vi.stubGlobal('fetch', fetchSpy);
    await ExchangeRateProvider.init();
    expect(fetchSpy).not.toHaveBeenCalled();
    expect(ExchangeRateProvider.getRate('USD', 'EUR')).toBe(0.9);
    expect(ExchangeRateProvider.getRates()).toEqual({ USD: 1, EUR: 0.9 });
  });

  it('fetches and stores fresh rates when the cache is absent', async () => {
    vi.stubGlobal('fetch', vi.fn().mockResolvedValue({
      ok: true,
      json: async () => ({
        rates: { USD: 1, GBP: 0.75 },
        time_last_update_utc: 'Mon, 24 Aug 2026 00:00:00 +0000'
      })
    }));
    await ExchangeRateProvider.init();
    const stored = JSON.parse(localStorage.getItem('er_cache'));
    expect(stored.rates.GBP).toBe(0.75);
    expect(ExchangeRateProvider.getLastUpdated()).toContain('24 Aug 2026');
  });

  it('falls back to stale cache after a network failure', async () => {
    localStorage.setItem('er_cache', JSON.stringify(cache({ cachedAt: 0 })));
    vi.stubGlobal('fetch', vi.fn().mockRejectedValue(new Error('offline')));
    await ExchangeRateProvider.init();
    expect(ExchangeRateProvider.getStaleCacheFlag()).toBe(true);
    expect(ExchangeRateProvider.getNoRatesFlag()).toBe(false);
  });

  it('rejects and records no-rates state without cache', async () => {
    vi.stubGlobal('fetch', vi.fn().mockResolvedValue({ ok: false, status: 503 }));
    await expect(ExchangeRateProvider.init()).rejects.toThrow(/unavailable/i);
    expect(ExchangeRateProvider.getNoRatesFlag()).toBe(true);
    expect(() => ExchangeRateProvider.getRate('USD', 'EUR')).toThrow(/not loaded/i);
  });

  it('rejects invalid response data and unavailable currency codes', async () => {
    vi.stubGlobal('fetch', vi.fn().mockResolvedValue({
      ok: true,
      json: async () => ({ result: 'success' })
    }));
    await expect(ExchangeRateProvider.init()).rejects.toThrow(/unavailable/i);
    ExchangeRateProvider._rates = { USD: 1 };
    expect(() => ExchangeRateProvider.getRate('USD', 'EUR')).toThrow(/not available/i);
  });
});
