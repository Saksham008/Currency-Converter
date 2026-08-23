const CACHE_KEY = 'er_cache';
const CACHE_TTL = 3_600_000; // 1 hour in ms
const API_URL = 'https://open.er-api.com/v6/latest/USD';

export const ExchangeRateProvider = {
  _rates: null,
  _lastUpdated: null,
  _staleCacheFlag: false,
  _noRatesFlag: false,

  /**
   * Returns true if cached data is younger than 1 hour.
   */
  isCacheValid(cachedAt, now) {
    return (now - cachedAt) < CACHE_TTL;
  },

  /**
   * Loads rates from localStorage cache or fetches from API.
   * Sets _rates, _lastUpdated, _staleCacheFlag, _noRatesFlag.
   */
  async init() {
    this._staleCacheFlag = false;
    this._noRatesFlag = false;

    // Try to read from cache
    let cached = null;
    try {
      const raw = localStorage.getItem(CACHE_KEY);
      if (raw) cached = JSON.parse(raw);
    } catch (e) {
      cached = null;
    }

    const now = Date.now();

    // Valid cache — use it, no network request
    if (cached && cached.rates && this.isCacheValid(cached.cachedAt, now)) {
      this._rates = cached.rates;
      this._lastUpdated = cached.lastUpdated || null;
      return;
    }

    // Attempt to fetch fresh rates
    try {
      const response = await fetch(API_URL);
      if (!response.ok) throw new Error(`HTTP ${response.status}`);
      const data = await response.json();
      if (!data.rates || typeof data.rates !== 'object') {
        throw new Error('Invalid API response: missing rates');
      }
      this._rates = data.rates;
      this._lastUpdated = data.time_last_update_utc || new Date().toISOString();
      // Persist fresh cache
      try {
        localStorage.setItem(CACHE_KEY, JSON.stringify({
          base: 'USD',
          rates: this._rates,
          cachedAt: Date.now(),
          lastUpdated: this._lastUpdated
        }));
      } catch (e) {
        console.warn('ExchangeRateProvider: could not write cache to localStorage', e);
      }
    } catch (fetchError) {
      // Fetch failed — fall back to stale cache if available
      if (cached && cached.rates) {
        this._rates = cached.rates;
        this._lastUpdated = cached.lastUpdated || null;
        this._staleCacheFlag = true;
      } else {
        // No cache and no network
        this._noRatesFlag = true;
        throw new Error('Exchange rates unavailable. Please check your internet connection.');
      }
    }
  },

  /**
   * Returns exchange rate of toCurrency relative to fromCurrency using USD pivot.
   * result = rates[to] / rates[from]
   */
  getRate(from, to) {
    if (!this._rates) throw new Error('Rates not loaded. Call init() first.');
    const fromRate = this._rates[from];
    const toRate = this._rates[to];
    if (!fromRate || !toRate) {
      throw new Error(`Rate not available for ${from} or ${to}`);
    }
    return toRate / fromRate;
  },

  /**
   * Returns ISO 8601 timestamp of last successful fetch, or null.
   */
  getLastUpdated() {
    return this._lastUpdated;
  },

  /**
   * Returns the raw rates object.
   */
  getRates() {
    return this._rates;
  },

  /**
   * Returns true if init() fell back to stale cached rates due to a fetch failure.
   * @returns {boolean}
   */
  getStaleCacheFlag() {
    return this._staleCacheFlag;
  },

  /**
   * Returns true if init() failed with no cache available (rates are unavailable).
   * @returns {boolean}
   */
  getNoRatesFlag() {
    return this._noRatesFlag;
  }
};

/**
 * Formats an ISO 8601 timestamp string into a human-readable local date/time.
 * Shows: date, hour, and minute in the user's local timezone.
 * Never returns "Invalid Date".
 *
 * @param {string} ts - ISO 8601 timestamp string
 * @returns {string}
 */
export function formatTimestamp(ts) {
  if (!ts) return 'Unknown';
  const date = new Date(ts);
  if (isNaN(date.getTime())) return 'Unknown';
  return date.toLocaleString(undefined, {
    year: 'numeric',
    month: 'short',
    day: 'numeric',
    hour: '2-digit',
    minute: '2-digit'
  });
}
