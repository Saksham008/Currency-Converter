const API_BASE = 'https://api.frankfurter.dev/v1';

function toDateKey(date) {
  return date.toISOString().slice(0, 10);
}

export const HistoricalRateProvider = {
  async getTrend(from, to, endDate = new Date(), days = 14) {
    if (!from || !to) throw new Error('A currency pair is required.');
    if (from === to) {
      const date = toDateKey(endDate);
      return {
        points: [{ date, rate: 1 }],
        startRate: 1,
        endRate: 1,
        changePercent: 0,
        direction: 'flat'
      };
    }

    const end = new Date(endDate);
    const start = new Date(end);
    start.setUTCDate(start.getUTCDate() - Math.max(1, days));
    const url = `${API_BASE}/${toDateKey(start)}..${toDateKey(end)}?from=${encodeURIComponent(from)}&to=${encodeURIComponent(to)}`;

    let response;
    try {
      response = await fetch(url);
    } catch {
      throw new Error('Historical trend is temporarily unavailable.');
    }
    if (!response.ok) {
      throw new Error('Historical trend is unavailable for this currency pair.');
    }

    const data = await response.json();
    const points = Object.entries(data.rates || {})
      .map(([date, rates]) => ({ date, rate: Number(rates?.[to]) }))
      .filter(point => Number.isFinite(point.rate) && point.rate > 0)
      .sort((a, b) => a.date.localeCompare(b.date));

    if (points.length === 0) {
      throw new Error('Historical trend is unavailable for this currency pair.');
    }

    const startRate = points[0].rate;
    const endRate = points.at(-1).rate;
    const changePercent = ((endRate - startRate) / startRate) * 100;
    return {
      points,
      startRate,
      endRate,
      changePercent,
      direction: changePercent > 0.01 ? 'up' : changePercent < -0.01 ? 'down' : 'flat'
    };
  }
};
