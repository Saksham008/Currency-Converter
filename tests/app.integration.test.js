import { readFileSync } from 'node:fs';
import { join } from 'node:path';
import fc from 'fast-check';

const html = readFileSync(join(process.cwd(), 'index.html'), 'utf8');

function installPage() {
  const parsed = new DOMParser().parseFromString(html, 'text/html');
  document.head.innerHTML = parsed.head.innerHTML;
  document.body.innerHTML = parsed.body.innerHTML;
  document.documentElement.dataset.theme = 'dark';
  delete document.documentElement.dataset.appInitialized;
}

async function bootstrap() {
  const fetchMock = vi.fn(async url => {
    if (String(url).includes('frankfurter')) {
      return {
        ok: true,
        json: async () => ({
          rates: {
            '2026-08-10': { EUR: 0.88 },
            '2026-08-17': { EUR: 0.89 },
            '2026-08-24': { EUR: 0.9 }
          }
        })
      };
    }
    return {
      ok: true,
      json: async () => ({
        rates: { USD: 1, EUR: 0.9, GBP: 0.8, JPY: 150 },
        time_last_update_utc: 'Mon, 24 Aug 2026 00:00:00 +0000'
      })
    };
  });
  vi.stubGlobal('fetch', fetchMock);
  vi.stubGlobal('matchMedia', vi.fn(() => ({
    matches: false,
    addEventListener: vi.fn(),
    removeEventListener: vi.fn()
  })));
  window.matchMedia = globalThis.matchMedia;

  const main = await import('../src/main.js');
  await main.initApp();
  return main;
}

function selectCurrency(containerId, code) {
  document.querySelector(`#${containerId} .currency-trigger`).click();
  document.querySelector(`#${containerId} [data-code="${code}"]`).click();
}

describe('application integration', () => {
  beforeEach(() => {
    vi.resetModules();
    vi.useFakeTimers();
    localStorage.clear();
    window.history.replaceState(null, '', '#/home');
    installPage();
  });

  afterEach(() => {
    vi.useRealTimers();
    vi.restoreAllMocks();
  });

  // Feature: currency-converter-app, Property 3: Swap is an involution
  it('restores every currency pair after two swaps', async () => {
    const { swapPair } = await bootstrap();
    fc.assert(fc.property(
      fc.constantFrom('USD', 'EUR', 'GBP', 'JPY'),
      fc.constantFrom('CAD', 'INR', 'AUD', 'CHF'),
      (from, to) => {
        const once = swapPair(from, to);
        expect(swapPair(...once)).toEqual([from, to]);
      }
    ), { numRuns: 100 });

    const amount = document.getElementById('amount-input');
    amount.value = '10';
    amount.dispatchEvent(new Event('input', { bubbles: true }));
    selectCurrency('from-currency-container', 'USD');
    selectCurrency('to-currency-container', 'EUR');

    const swap = document.getElementById('swap-btn');
    swap.click();
    expect(document.querySelector('#from-currency-container .currency-code').textContent).toBe('EUR');
    swap.click();
    expect(document.querySelector('#from-currency-container .currency-code').textContent).toBe('USD');
  });

  it('converts input, announces it, stores history, and exposes export', async () => {
    await bootstrap();
    const amount = document.getElementById('amount-input');
    const convert = document.getElementById('convert-btn');
    expect(amount.disabled).toBe(false);
    expect(amount.max).toBe('999999999999');
    expect(amount.value).toBe('1000');
    expect(convert.disabled).toBe(false);
    expect(document.getElementById('result-display').textContent).toContain('900');
    expect(document.querySelectorAll('.history-item')).toHaveLength(0);

    amount.value = '10000000000000';
    amount.dispatchEvent(new Event('input', { bubbles: true }));
    expect(amount.value).toBe('999999999999');

    amount.value = '10';
    amount.dispatchEvent(new Event('input', { bubbles: true }));
    expect(document.querySelector('#from-currency-container .currency-trigger').disabled).toBe(false);
    expect(document.querySelector('.quick-pair').disabled).toBe(false);
    document.querySelector('[data-from="USD"][data-to="EUR"]').click();
    expect(document.querySelector('#from-currency-container .currency-code').textContent).toBe('USD');
    expect(document.querySelector('#to-currency-container .currency-code').textContent).toBe('EUR');
    expect(convert.disabled).toBe(false);
    expect(document.getElementById('result-display').textContent).toContain('9.00');
    expect(document.querySelectorAll('.history-item')).toHaveLength(0);

    convert.click();

    expect(document.getElementById('result-display').textContent).toContain('9');
    expect(document.getElementById('sr-live').textContent).toMatch(/saved to history/i);
    expect(document.querySelectorAll('.history-item')).toHaveLength(1);
    expect(document.getElementById('export-btn').classList).toContain('visible');

    amount.value = '25';
    document.querySelector('[data-testid="nav-history"]').click();
    expect(document.getElementById('view-home').hidden).toBe(true);
    expect(document.getElementById('view-history').hidden).toBe(false);
    document.querySelector('[data-testid="history-item-restore"]').click();
    expect(amount.value).toBe('10');
    expect(document.getElementById('result-display').textContent).toContain('9.00');
    expect(document.getElementById('view-home').hidden).toBe(false);
  });

  it('deducts percentage and destination fees and rejects invalid percentages', async () => {
    await bootstrap();
    const fee = document.getElementById('fee-percent');
    const fixed = document.getElementById('fee-fixed');
    fee.value = '2';
    fixed.value = '5';
    fixed.dispatchEvent(new Event('input'));
    expect(document.getElementById('net-payout').textContent).toContain('877.00');
    fee.value = '101';
    fee.dispatchEvent(new Event('input'));
    expect(document.getElementById('net-payout').textContent).toBe('Check fees');
    document.getElementById('swap-btn').click();
    expect(fixed.value).toBe('0');
  });

  it('clears history and toggles the persisted theme', async () => {
    await bootstrap();
    const amount = document.getElementById('amount-input');
    amount.value = '10';
    amount.dispatchEvent(new Event('input', { bubbles: true }));
    selectCurrency('from-currency-container', 'USD');
    selectCurrency('to-currency-container', 'EUR');
    document.getElementById('convert-btn').click();

    document.getElementById('clear-btn').click();
    expect(document.querySelectorAll('.history-item')).toHaveLength(0);
    expect(document.getElementById('empty-state').hidden).toBe(false);
    expect(document.getElementById('toast-message').textContent).toMatch(/cleared successfully/i);

    document.getElementById('clear-btn').click();
    expect(document.getElementById('toast-message').textContent).toMatch(/already empty/i);
    expect(document.getElementById('toast').classList).toContain('warning');

    document.getElementById('theme-toggle').click();
    expect(document.documentElement.dataset.theme).toBe('light');
    expect(localStorage.getItem('cc_theme')).toBe('light');
  });

  it('opens and closes the overlay drawer with synchronized ARIA state', async () => {
    await bootstrap();
    const toggle = document.querySelector('[data-testid="nav-toggle"]');
    const drawer = document.querySelector('[data-testid="drawer"]');
    const backdrop = document.querySelector('[data-testid="drawer-backdrop"]');

    toggle.click();
    expect(toggle.getAttribute('aria-expanded')).toBe('true');
    expect(drawer.getAttribute('aria-hidden')).toBe('false');
    expect(drawer.classList).toContain('open');
    expect(backdrop.hidden).toBe(false);

    backdrop.click();
    expect(toggle.getAttribute('aria-expanded')).toBe('false');
    expect(drawer.getAttribute('aria-hidden')).toBe('true');

    toggle.click();
    document.dispatchEvent(new KeyboardEvent('keydown', { key: 'Escape', bubbles: true }));
    expect(drawer.classList).not.toContain('open');
    expect(document.activeElement).toBe(toggle);
  });

  it('routes to History, filters records, and expands real trend details', async () => {
    await bootstrap();
    const amount = document.getElementById('amount-input');
    amount.value = '10';
    amount.dispatchEvent(new Event('input', { bubbles: true }));
    selectCurrency('from-currency-container', 'USD');
    selectCurrency('to-currency-container', 'EUR');
    document.getElementById('convert-btn').click();

    document.querySelector('[data-testid="nav-history"]').click();
    expect(document.body.dataset.view).toBe('history');
    expect(document.getElementById('history-pair-filter').value).toBe('');
    expect(document.getElementById('history-pair-filter').textContent).toContain('USD → EUR');

    const search = document.querySelector('[data-testid="history-search"]');
    search.value = 'GBP';
    search.dispatchEvent(new Event('input', { bubbles: true }));
    expect(document.querySelectorAll('[data-testid="history-item"]')).toHaveLength(0);
    expect(document.querySelector('.empty-state-title').textContent).toMatch(/no matching/i);

    document.querySelector('[data-testid="history-reset-filters"]').click();
    const details = document.querySelector('[data-testid="history-item-expand"]');
    details.click();
    await vi.runAllTimersAsync();
    expect(fetch).toHaveBeenCalledWith(expect.stringContaining('frankfurter'));
    expect(document.querySelector('.trend-host')).not.toBeNull();
    expect(details.getAttribute('aria-expanded')).toBe('true');
  });

  // Feature: currency-converter-app, Property 15: Accessible labels
  it('labels every rendered interactive control and includes landmarks', async () => {
    await bootstrap();
    expect(document.title).toBe('Currency Converter');
    expect(document.querySelector('header')).not.toBeNull();
    expect(document.querySelector('main')).not.toBeNull();
    expect(document.querySelector('footer')).not.toBeNull();

    const controls = document.querySelectorAll(
      'input, button, select, [role="button"], [role="combobox"]'
    );
    controls.forEach(control => {
      const id = control.id;
      const hasLabel = Boolean(
        (control.tagName === 'BUTTON' && control.textContent.trim()) ||
        control.getAttribute('aria-label') ||
        control.getAttribute('aria-labelledby') ||
        (id && document.querySelector(`label[for="${id}"]`))
      );
      expect(hasLabel, control.outerHTML).toBe(true);
    });
    expect(document.querySelector('.currency-search').maxLength).toBe(100);
  });

  it('disables conversion and displays an accessible error without rates', async () => {
    vi.stubGlobal('fetch', vi.fn().mockRejectedValue(new Error('offline')));
    vi.stubGlobal('matchMedia', vi.fn(() => ({
      matches: false,
      addEventListener: vi.fn()
    })));
    window.matchMedia = globalThis.matchMedia;

    const { initApp } = await import('../src/main.js');
    await initApp();
    expect(document.getElementById('amount-input').disabled).toBe(true);
    expect(document.getElementById('rate-error').hidden).toBe(false);
    expect(document.getElementById('rate-error').textContent).toMatch(/unavailable/i);
  });
});
