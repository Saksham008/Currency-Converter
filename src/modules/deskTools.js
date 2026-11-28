import { HistoricalRateProvider } from './historicalRateProvider.js';
import { ExchangeRateProvider } from './exchangeRateProvider.js';

let quote;
let source;
let target;
let days = 30;
let request = 0;
const byId = id => document.getElementById(id);

function updatePayout() {
  const percent = byId('fee-percent');
  const fixed = byId('fee-fixed');
  const output = byId('net-payout');
  const valid = [percent, fixed].every(input => input.validity.valid);
  if (!quote || !valid) {
    output.textContent = valid ? '—' : 'Check fees';
    return;
  }
  const afterFees = quote.result * (1 - Number(percent.value) / 100) - Number(fixed.value);
  output.textContent = new Intl.NumberFormat(undefined, {
    style: 'currency', currency: target
  }).format(Math.max(0, afterFees));
}

function drawChart(points) {
  const host = byId('market-chart');
  const rates = points.map(point => point.rate);
  const low = Math.min(...rates);
  const high = Math.max(...rates);
  const coords = points.map(({ rate }, i) => {
    const x = i * 500 / Math.max(points.length - 1, 1);
    const y = high === low ? 45 : 82 - (rate - low) / (high - low) * 75;
    return [x, y];
  });
  if (coords.length === 1) coords.push([500, 45]);
  const ns = 'http://www.w3.org/2000/svg';
  const svg = document.createElementNS(ns, 'svg');
  svg.setAttribute('viewBox', '0 0 500 90');
  svg.setAttribute('preserveAspectRatio', 'none');
  svg.setAttribute('aria-hidden', 'true');
  const line = document.createElementNS(ns, 'polyline');
  line.setAttribute('points', coords.map(point => point.join(',')).join(' '));
  line.setAttribute('vector-effect', 'non-scaling-stroke');
  svg.append(line);
  const axis = document.createElement('div');
  axis.className = 'chart-axis';
  for (const point of [points[0], points.at(-1)]) {
    const label = document.createElement('span');
    label.textContent = point.date + ' · ' + Number(point.rate.toPrecision(6));
    axis.append(label);
  }
  host.replaceChildren(svg, axis);
}

async function loadChart() {
  const version = ++request;
  const caption = byId('trend-caption');
  byId('market-chart').replaceChildren();
  caption.textContent = 'Loading historical rates…';
  try {
    const trend = await HistoricalRateProvider.getTrend(source, target, new Date(), days);
    if (version !== request) return;
    const change = new Intl.NumberFormat(undefined, {
      signDisplay: 'exceptZero', maximumFractionDigits: 2
    }).format(trend.changePercent);
    caption.textContent = source + ' / ' + target + '   ·   ' + change + '% · Frankfurter';
    drawChart(trend.points);
  } catch (error) {
    if (version === request) caption.textContent = error.message;
  }
}

export function initDeskTools() {
  for (const id of ['fee-percent', 'fee-fixed']) byId(id).addEventListener('input', updatePayout);
  document.querySelectorAll('[data-days]').forEach(button => {
    button.addEventListener('click', () => {
      days = Number(button.dataset.days);
      document.querySelectorAll('[data-days]').forEach(item =>
        item.setAttribute('aria-pressed', String(item === button)));
      if (source && target) loadChart();
    });
  });
}

export function updateDeskTools(from, to, record) {
  const changed = from !== source || to !== target;
  if (target && to !== target) byId('fee-fixed').value = '0';
  source = from;
  target = to;
  quote = record;
  byId('note-pair').textContent = from + ' / ' + to;
  byId('fee-code').textContent = to;
  updatePayout();
  const rates = ExchangeRateProvider.getRates();
  const board = byId('currency-board');
  board.replaceChildren();
  byId('board-amount').textContent = record ? record.amount.toLocaleString() + ' ' + from : 'Enter an amount';
  if (record && rates?.[from]) {
    for (const code of ['USD', 'EUR', 'GBP', 'JPY', 'INR'].filter(code => code !== from && rates[code]).slice(0, 4)) {
      const cell = document.createElement('div');
      const label = document.createElement('span');
      label.textContent = code;
      const amount = document.createElement('strong');
      amount.textContent = new Intl.NumberFormat(undefined, { style: 'currency', currency: code })
        .format(record.amount * rates[code] / rates[from]);
      cell.append(label, amount);
      board.append(cell);
    }
  }
  if (changed) loadChart();
}
