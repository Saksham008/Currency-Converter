import { HistoricalRateProvider } from '../src/modules/historicalRateProvider.js';

describe('HistoricalRateProvider', () => {
  afterEach(() => vi.restoreAllMocks());

  it('returns sorted trend points and direction from Frankfurter', async () => {
    vi.stubGlobal('fetch', vi.fn().mockResolvedValue({
      ok: true,
      json: async () => ({
        rates: {
          '2026-08-03': { EUR: 0.91 },
          '2026-08-01': { EUR: 0.9 },
          '2026-08-02': { EUR: 0.92 }
        }
      })
    }));

    const trend = await HistoricalRateProvider.getTrend(
      'USD',
      'EUR',
      new Date('2026-08-03T12:00:00Z'),
      3
    );
    expect(trend.points.map(point => point.date)).toEqual([
      '2026-08-01',
      '2026-08-02',
      '2026-08-03'
    ]);
    expect(trend.startRate).toBe(0.9);
    expect(trend.endRate).toBe(0.91);
    expect(trend.direction).toBe('up');
    expect(fetch).toHaveBeenCalledWith(expect.stringContaining('USD'));
  });

  it('returns a flat trend without fetching identical currencies', async () => {
    const fetchMock = vi.fn();
    vi.stubGlobal('fetch', fetchMock);
    const trend = await HistoricalRateProvider.getTrend('EUR', 'EUR', new Date('2026-08-03'));
    expect(trend.direction).toBe('flat');
    expect(trend.endRate).toBe(1);
    expect(fetchMock).not.toHaveBeenCalled();
  });

  it('reports unsupported pairs, malformed data, and network failures', async () => {
    vi.stubGlobal('fetch', vi.fn().mockResolvedValue({ ok: false }));
    await expect(HistoricalRateProvider.getTrend('USD', 'ZZZ')).rejects.toThrow(/unavailable/i);

    fetch.mockResolvedValue({ ok: true, json: async () => ({ rates: {} }) });
    await expect(HistoricalRateProvider.getTrend('USD', 'EUR')).rejects.toThrow(/unavailable/i);

    fetch.mockRejectedValue(new Error('offline'));
    await expect(HistoricalRateProvider.getTrend('USD', 'EUR')).rejects.toThrow(/temporarily/i);
  });
});
