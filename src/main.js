import { CURRENCIES } from './currencies.js';
import { Animator } from './modules/animator.js';
import { Converter, MAX_AMOUNT } from './modules/converter.js';
import { CurrencySelector } from './modules/currencySelector.js';
import { ExchangeRateProvider, formatTimestamp } from './modules/exchangeRateProvider.js';
import { HistoricalRateProvider } from './modules/historicalRateProvider.js';
import { HistoryManager } from './modules/historyManager.js';
import { PdfExporter } from './modules/pdfExporter.js';
import { ThemeManager } from './modules/themeManager.js';

const state = {
  from: '',
  to: '',
  currentConversion: null,
  view: 'home',
  drawerOpen: false,
  initPromise: null
};

function getElements() {
  return {
    amount: document.getElementById('amount-input'),
    amountError: document.getElementById('amount-error'),
    result: document.getElementById('result-display'),
    rateDetail: document.getElementById('rate-detail'),
    rateTimestamp: document.getElementById('rate-timestamp'),
    rateError: document.getElementById('rate-error'),
    historyList: document.getElementById('history-list'),
    emptyState: document.getElementById('empty-state'),
    exportButton: document.getElementById('export-btn'),
    convertButton: document.getElementById('convert-btn'),
    swapButton: document.getElementById('swap-btn'),
    clearButton: document.getElementById('clear-btn'),
    themeButton: document.getElementById('theme-toggle'),
    toast: document.getElementById('toast'),
    toastMessage: document.getElementById('toast-message'),
    toastClose: document.getElementById('toast-close'),
    liveRegion: document.getElementById('sr-live'),
    navToggle: document.getElementById('nav-toggle'),
    drawer: document.getElementById('app-drawer'),
    drawerBackdrop: document.getElementById('drawer-backdrop'),
    drawerClose: document.getElementById('drawer-close'),
    homeView: document.getElementById('view-home'),
    historyView: document.getElementById('view-history'),
    historySearch: document.getElementById('history-search'),
    historyDateFrom: document.getElementById('history-date-from'),
    historyDateTo: document.getElementById('history-date-to'),
    historyPairFilter: document.getElementById('history-pair-filter'),
    historyResetFilters: document.getElementById('history-reset-filters'),
    historyResultsCount: document.getElementById('history-results-count')
  };
}

function announce(message) {
  const { liveRegion } = getElements();
  if (liveRegion) liveRegion.textContent = message;
}

function showToast(message, type = 'warning') {
  const { toast, toastMessage } = getElements();
  if (!toast || !toastMessage) return;
  toastMessage.textContent = message;
  toast.className = `toast ${type} visible`;
}

export function swapPair(from, to) {
  return [to, from];
}

function routeFromHash() {
  return window.location.hash === '#/history' ? 'history' : 'home';
}

export function openDrawer() {
  const { navToggle, drawer, drawerBackdrop } = getElements();
  if (!navToggle || !drawer || !drawerBackdrop || state.drawerOpen) return;
  state.drawerOpen = true;
  drawer.inert = false;
  drawer.classList.add('open');
  drawer.setAttribute('aria-hidden', 'false');
  drawerBackdrop.hidden = false;
  drawerBackdrop.classList.add('visible');
  navToggle.setAttribute('aria-expanded', 'true');
  navToggle.setAttribute('aria-label', 'Close navigation menu');
  document.body.classList.add('drawer-open');
  drawer.querySelector('a')?.focus();
}

export function closeDrawer({ restoreFocus = true } = {}) {
  const { navToggle, drawer, drawerBackdrop } = getElements();
  if (!navToggle || !drawer || !drawerBackdrop || !state.drawerOpen) return;
  state.drawerOpen = false;
  drawer.inert = true;
  drawer.classList.remove('open');
  drawer.setAttribute('aria-hidden', 'true');
  drawerBackdrop.classList.remove('visible');
  drawerBackdrop.hidden = true;
  navToggle.setAttribute('aria-expanded', 'false');
  navToggle.setAttribute('aria-label', 'Open navigation menu');
  document.body.classList.remove('drawer-open');
  if (restoreFocus) navToggle.focus();
}

export function setView(view, { updateHash = true } = {}) {
  const nextView = view === 'history' ? 'history' : 'home';
  const { homeView, historyView } = getElements();
  if (!homeView || !historyView) return;
  state.view = nextView;
  const showHistory = nextView === 'history';
  homeView.hidden = showHistory;
  homeView.inert = showHistory;
  historyView.hidden = !showHistory;
  historyView.inert = !showHistory;
  document.body.dataset.view = nextView;

  document.querySelectorAll('[data-view-link]').forEach(link => {
    const active = link.dataset.viewLink === nextView;
    link.classList.toggle('active', active);
    if (active) link.setAttribute('aria-current', 'page');
    else link.removeAttribute('aria-current');
  });

  if (showHistory) renderHistory();
  if (updateHash && window.location.hash !== `#/${nextView}`) {
    window.location.hash = `#/${nextView}`;
  }
  closeDrawer({ restoreFocus: false });
  announce(showHistory ? 'History view opened.' : 'Currency converter opened.');
}

function renderSelectors() {
  CurrencySelector.render('from-currency-container', CURRENCIES, state.from, (code) => {
    state.from = code;
    clearDisplayedResult();
    updateConvertButton();
  });
  CurrencySelector.render('to-currency-container', CURRENCIES, state.to, (code) => {
    state.to = code;
    clearDisplayedResult();
    updateConvertButton();
  });
  updateSelectorAvailability();
}

function restoreHistoryRecord(record) {
  const { amount } = getElements();
  state.from = record.from;
  state.to = record.to;
  if (amount) amount.value = String(record.amount);
  renderSelectors();
  clearDisplayedResult();
  updateConvertButton();
  setView('home');
  announce('Previous conversion loaded. Select Convert Currency to calculate it again.');
}

function createTrendBars(trend) {
  const chart = document.createElement('div');
  chart.className = 'trend-chart';
  chart.setAttribute('aria-label', `Historical rate changed ${trend.changePercent.toFixed(2)} percent`);
  const values = trend.points.map(point => point.rate);
  const min = Math.min(...values);
  const max = Math.max(...values);
  trend.points.forEach(point => {
    const bar = document.createElement('span');
    const ratio = max === min ? 0.5 : (point.rate - min) / (max - min);
    bar.style.height = `${24 + ratio * 46}px`;
    bar.title = `${point.date}: ${point.rate}`;
    chart.appendChild(bar);
  });
  return chart;
}

async function loadHistoricalDetails(record, container) {
  const trendHost = container.querySelector('.trend-host');
  trendHost.textContent = 'Loading historical trend…';
  try {
    const trend = await HistoricalRateProvider.getTrend(
      record.from,
      record.to,
      new Date(record.timestamp)
    );
    trendHost.replaceChildren();
    const summary = document.createElement('div');
    summary.className = `trend-summary ${trend.direction}`;
    const arrow = trend.direction === 'up' ? '↑' : trend.direction === 'down' ? '↓' : '→';
    summary.textContent = `${arrow} ${Math.abs(trend.changePercent).toFixed(2)}% over ${trend.points.length} market days`;
    trendHost.append(summary, createTrendBars(trend));
  } catch (error) {
    trendHost.className = 'trend-host trend-unavailable';
    trendHost.textContent = `${error.message} Stored conversion rate: ${record.rate}.`;
  }
}

function createHistoryItem(record, index) {
  const item = document.createElement('li');
  item.className = 'history-item';
  item.dataset.testid = 'history-item';
  const conversion = document.createElement('span');
  conversion.className = 'history-conversion';
  conversion.textContent = `${record.amount} ${record.from} → ${record.result} ${record.to}`;
  const time = document.createElement('time');
  time.className = 'history-time';
  time.dateTime = record.timestamp;
  time.textContent = new Date(record.timestamp).toLocaleString();

  const summary = document.createElement('div');
  summary.className = 'history-item-summary';
  const primary = document.createElement('div');
  primary.className = 'history-item-primary';
  primary.append(conversion, time);
  const actions = document.createElement('div');
  actions.className = 'history-item-actions';
  const detailsButton = document.createElement('button');
  detailsButton.type = 'button';
  detailsButton.className = 'history-details-toggle';
  detailsButton.textContent = 'More Details';
  detailsButton.setAttribute('aria-expanded', 'false');
  detailsButton.dataset.testid = 'history-item-expand';
  const restoreButton = document.createElement('button');
  restoreButton.type = 'button';
  restoreButton.className = 'history-restore';
  restoreButton.textContent = 'Use in Converter';
  restoreButton.setAttribute('aria-label', `Use ${record.amount} ${record.from} to ${record.to} in converter`);
  restoreButton.dataset.testid = 'history-item-restore';
  actions.append(detailsButton, restoreButton);
  summary.append(primary, actions);

  const details = document.createElement('div');
  details.className = 'history-details';
  details.hidden = true;
  const detailGrid = document.createElement('div');
  detailGrid.className = 'history-detail-grid';
  [
    ['Pair', `${record.from} / ${record.to}`],
    ['Rate at conversion', String(record.rate)],
    ['Converted', `${record.result} ${record.to}`]
  ].forEach(([label, value]) => {
    const cell = document.createElement('span');
    const caption = document.createElement('small');
    const strong = document.createElement('strong');
    caption.textContent = label;
    strong.textContent = value;
    cell.append(caption, strong);
    detailGrid.appendChild(cell);
  });
  const trendHost = document.createElement('div');
  trendHost.className = 'trend-host';
  trendHost.setAttribute('aria-live', 'polite');
  details.append(detailGrid, trendHost);

  detailsButton.addEventListener('click', () => {
    const expanding = details.hidden;
    details.hidden = !expanding;
    detailsButton.setAttribute('aria-expanded', String(expanding));
    detailsButton.textContent = expanding ? 'Hide Details' : 'More Details';
    if (expanding && !details.dataset.loaded) {
      details.dataset.loaded = 'true';
      loadHistoricalDetails(record, details);
    }
  });
  restoreButton.addEventListener('click', () => restoreHistoryRecord(record));
  item.append(summary, details);
  if (index === 0) item.dataset.newest = 'true';
  return item;
}

function getFilteredHistory(records) {
  const { historySearch, historyDateFrom, historyDateTo, historyPairFilter } = getElements();
  const query = historySearch?.value.trim().toLowerCase() || '';
  const fromDate = historyDateFrom?.value || '';
  const toDate = historyDateTo?.value || '';
  const pair = historyPairFilter?.value || '';
  return records.filter(record => {
    const haystack = `${record.amount} ${record.from} ${record.to} ${record.result} ${record.rate}`.toLowerCase();
    const date = String(record.timestamp).slice(0, 10);
    return (!query || haystack.includes(query)) &&
      (!fromDate || date >= fromDate) &&
      (!toDate || date <= toDate) &&
      (!pair || `${record.from}-${record.to}` === pair);
  });
}

function populatePairFilter(records) {
  const { historyPairFilter } = getElements();
  if (!historyPairFilter) return;
  const selected = historyPairFilter.value;
  const pairs = [...new Set(records.map(record => `${record.from}-${record.to}`))].sort();
  historyPairFilter.replaceChildren(new Option('All pairs', ''));
  pairs.forEach(pair => {
    const [from, to] = pair.split('-');
    historyPairFilter.add(new Option(`${from} → ${to}`, pair));
  });
  historyPairFilter.value = pairs.includes(selected) ? selected : '';
}

function renderHistory({ animateNewest = false } = {}) {
  const { historyList, emptyState, exportButton, historyResultsCount } = getElements();
  if (!historyList || !emptyState || !exportButton) return;

  const records = HistoryManager.getAll();
  populatePairFilter(records);
  const filteredRecords = getFilteredHistory(records);
  historyList.replaceChildren();
  filteredRecords.forEach((record, index) => {
    historyList.appendChild(createHistoryItem(record, index));
  });

  const hasRecords = records.length > 0;
  emptyState.hidden = filteredRecords.length > 0;
  const title = emptyState.querySelector('.empty-state-title');
  const copy = emptyState.querySelector('.empty-state-copy');
  if (title && copy) {
    title.textContent = hasRecords ? 'No matching conversions' : 'No conversions yet';
    copy.textContent = hasRecords
      ? 'Try changing or resetting your history filters.'
      : 'Complete a conversion on Home and it will appear here.';
  }
  exportButton.classList.toggle('visible', hasRecords);
  if (historyResultsCount) {
    historyResultsCount.textContent = `${filteredRecords.length} of ${records.length} conversions`;
  }
  if (animateNewest && historyList.firstElementChild) {
    Animator.historySlideIn(historyList.firstElementChild);
  }
}

function showValidation(message) {
  const { amount, amountError } = getElements();
  if (!amount || !amountError) return;
  amount.classList.toggle('error', Boolean(message));
  amount.setAttribute('aria-invalid', String(Boolean(message)));
  amountError.textContent = message;
  amountError.classList.toggle('visible', Boolean(message));
}

function clearDisplayedResult() {
  const { result, rateDetail } = getElements();
  if (result) result.textContent = '—';
  if (rateDetail) rateDetail.textContent = '—';
  state.currentConversion = null;
}

function updateConvertButton() {
  const { amount, convertButton } = getElements();
  if (!amount || !convertButton) return;
  const validAmount = Converter.validate(amount.value).valid;
  const ratesReady = Boolean(ExchangeRateProvider.getRates()) && !amount.disabled;
  convertButton.disabled = !(validAmount && ratesReady && state.from && state.to);
}

function updateSelectorAvailability() {
  const { amount } = getElements();
  if (!amount) return;
  const canSelect = Converter.validate(amount.value).valid &&
    Boolean(ExchangeRateProvider.getRates()) &&
    !amount.disabled;
  document.querySelectorAll('.currency-trigger').forEach(trigger => {
    trigger.disabled = !canSelect;
  });
  document.querySelectorAll('.quick-pair').forEach(button => {
    button.disabled = !canSelect;
  });
}

function performConversion({ saveHistory = true } = {}) {
  const { amount, result, rateDetail } = getElements();
  if (!amount || !result || !rateDetail || amount.disabled) return;

  const conversion = Converter.convert(
    amount.value,
    state.from,
    state.to,
    ExchangeRateProvider.getRates()
  );

  if (!conversion.success) {
    showValidation(conversion.message);
    result.textContent = '—';
    rateDetail.textContent = '—';
    state.currentConversion = null;
    announce(conversion.message);
    return;
  }

  showValidation('');
  const record = {
    id: globalThis.crypto?.randomUUID?.() ?? `${Date.now()}-${Math.random()}`,
    amount: Number(amount.value),
    from: state.from,
    to: state.to,
    result: conversion.result,
    rate: conversion.rate,
    timestamp: new Date().toISOString()
  };
  state.currentConversion = record;

  result.textContent = `${conversion.result.toLocaleString()} ${state.to}`;
  rateDetail.textContent = `1 ${state.from} = ${conversion.rate} ${state.to}`;
  announce(`${record.amount} ${state.from} equals ${conversion.result} ${state.to}`);
  Animator.resultFlip(result);

  if (saveHistory) {
    HistoryManager.add(record);
    renderHistory({ animateNewest: true });
  }
}

function wireEvents() {
  const elements = getElements();

  elements.amount?.addEventListener('input', () => {
    const numericValue = Number(elements.amount.value);
    if (Number.isFinite(numericValue) && numericValue > MAX_AMOUNT) {
      elements.amount.value = String(MAX_AMOUNT);
      showValidation(`Amount cannot exceed ${MAX_AMOUNT.toLocaleString()}.`);
    } else {
      showValidation('');
    }
    clearDisplayedResult();
    updateSelectorAvailability();
    updateConvertButton();
  });
  elements.amount?.addEventListener('blur', () => {
    if (!elements.amount.value.trim()) return;
    const validation = Converter.validate(elements.amount.value);
    showValidation(validation.valid ? '' : validation.message);
  });
  elements.amount?.addEventListener('keydown', (event) => {
    if (event.key === 'Enter' && !elements.convertButton?.disabled) {
      event.preventDefault();
      elements.convertButton.click();
    }
  });
  elements.convertButton?.addEventListener('click', () => performConversion());

  elements.navToggle?.addEventListener('click', () => {
    if (state.drawerOpen) closeDrawer();
    else openDrawer();
  });
  elements.drawerClose?.addEventListener('click', () => closeDrawer());
  elements.drawerBackdrop?.addEventListener('click', () => closeDrawer());
  document.querySelectorAll('[data-view-link]').forEach(link => {
    link.addEventListener('click', () => setView(link.dataset.viewLink, { updateHash: false }));
  });
  window.addEventListener('hashchange', () => setView(routeFromHash(), { updateHash: false }));
  document.addEventListener('click', event => {
    if (!state.drawerOpen || elements.drawer?.contains(event.target) || elements.navToggle?.contains(event.target)) return;
    closeDrawer();
  });
  document.addEventListener('keydown', event => {
    if (event.key === 'Escape' && state.drawerOpen) {
      closeDrawer();
      return;
    }
    if (event.key !== 'Tab' || !state.drawerOpen) return;
    const focusable = [...elements.drawer.querySelectorAll('a[href], button:not(:disabled)')];
    const first = focusable[0];
    const last = focusable.at(-1);
    if (event.shiftKey && document.activeElement === first) {
      event.preventDefault();
      last?.focus();
    } else if (!event.shiftKey && document.activeElement === last) {
      event.preventDefault();
      first?.focus();
    }
  });

  document.querySelectorAll('.quick-pair').forEach(button => {
    button.addEventListener('click', () => {
      state.from = button.dataset.from;
      state.to = button.dataset.to;
      renderSelectors();
      clearDisplayedResult();
      updateConvertButton();
      announce(`${state.from} to ${state.to} selected. Select Convert Currency to calculate.`);
    });
  });

  elements.swapButton?.addEventListener('click', () => {
    [state.from, state.to] = swapPair(state.from, state.to);
    renderSelectors();
    Animator.swapRotate(elements.swapButton.querySelector('svg'));
    clearDisplayedResult();
    updateSelectorAvailability();
    updateConvertButton();
  });

  elements.clearButton?.addEventListener('click', () => {
    if (HistoryManager.getAll().length === 0) {
      const message = 'Your conversion history is already empty — nothing to clear.';
      showToast(message, 'warning');
      announce(message);
      return;
    }
    HistoryManager.clear();
    renderHistory();
    const message = 'Conversion history cleared successfully.';
    showToast(message, 'success');
    announce(message);
  });

  const rerenderHistory = () => renderHistory();
  elements.historySearch?.addEventListener('input', rerenderHistory);
  elements.historyDateFrom?.addEventListener('change', rerenderHistory);
  elements.historyDateTo?.addEventListener('change', rerenderHistory);
  elements.historyPairFilter?.addEventListener('change', rerenderHistory);
  elements.historyResetFilters?.addEventListener('click', () => {
    elements.historySearch.value = '';
    elements.historyDateFrom.value = '';
    elements.historyDateTo.value = '';
    elements.historyPairFilter.value = '';
    renderHistory();
    announce('History filters reset.');
  });

  elements.exportButton?.addEventListener('click', () => {
    PdfExporter.export(state.currentConversion, HistoryManager.load());
  });

  elements.themeButton?.addEventListener('click', () => ThemeManager.toggle());
  elements.toastClose?.addEventListener('click', () => elements.toast?.classList.remove('visible'));
}

async function initializeApp() {
  const root = document.documentElement;
  root.dataset.appInitialized = 'true';

  ThemeManager.init();
  Animator.init();
  wireEvents();
  renderHistory();
  setView(routeFromHash(), { updateHash: false });

  const { amount, rateTimestamp, rateError } = getElements();
  try {
    await ExchangeRateProvider.init();
    renderSelectors();
    if (amount) amount.disabled = false;
    updateSelectorAvailability();
    updateConvertButton();
    if (rateTimestamp) {
      rateTimestamp.textContent = `Updated ${formatTimestamp(ExchangeRateProvider.getLastUpdated())}`;
    }
    if (ExchangeRateProvider.getStaleCacheFlag()) {
      showToast(
        `Rates may be outdated — using cached data from ${formatTimestamp(
          ExchangeRateProvider.getLastUpdated()
        )}.`
      );
    }
  } catch (error) {
    if (amount) amount.disabled = true;
    if (rateTimestamp) rateTimestamp.textContent = 'Rates unavailable';
    if (rateError) {
      rateError.hidden = false;
      rateError.textContent = error.message;
    }
    announce(error.message);
  }
}

export function initApp() {
  if (!state.initPromise) {
    state.initPromise = initializeApp();
  }
  return state.initPromise;
}

if (document.readyState === 'loading') {
  document.addEventListener('DOMContentLoaded', initApp, { once: true });
} else {
  initApp();
}
