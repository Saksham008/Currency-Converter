import fc from 'fast-check';
import { CurrencySelector } from '../src/modules/currencySelector.js';

const currencies = [
  { code: 'USD', name: 'United States Dollar', flag: '🇺🇸' },
  { code: 'EUR', name: 'Euro', flag: '🇪🇺' },
  { code: 'JPY', name: 'Japanese Yen', flag: '🇯🇵' }
];

describe('CurrencySelector', () => {
  beforeEach(() => {
    document.body.innerHTML = `
      <input id="amount" aria-label="Amount">
      <div id="selector"></div>
      <button id="outside">Outside</button>
    `;
  });

  // Feature: currency-converter-app, Property 14: Currency filter correctness
  it('returns exactly currencies matching code or name', () => {
    const currencyArbitrary = fc.record({
      code: fc.string({ minLength: 3, maxLength: 3 }),
      name: fc.string({ minLength: 1 }),
      flag: fc.string()
    });
    fc.assert(fc.property(
      fc.array(currencyArbitrary, { maxLength: 30 }),
      fc.string(),
      (items, query) => {
        const result = CurrencySelector.filter(items, query);
        if (query.trim() === '') {
          expect(result).toEqual(items);
        } else {
          const q = query.toLowerCase();
          expect(result.every(item =>
            item.code.toLowerCase().includes(q) || item.name.toLowerCase().includes(q)
          )).toBe(true);
          expect(result).toEqual(items.filter(item =>
            item.code.toLowerCase().includes(q) || item.name.toLowerCase().includes(q)
          ));
        }
      }
    ), { numRuns: 100 });
  });

  it('renders an accessible searchable selector', () => {
    CurrencySelector.render('selector', currencies, 'EUR');
    expect(document.querySelector('.currency-trigger').getAttribute('aria-label')).toContain('EUR');
    expect(document.querySelector('.currency-search').maxLength).toBe(100);
    expect(document.querySelectorAll('[role="option"]')).toHaveLength(3);
    expect(document.querySelector('[aria-selected="true"]').dataset.code).toBe('EUR');
  });

  it('renders a blank prompt when no currency has been selected', () => {
    CurrencySelector.render('selector', currencies, '');
    const trigger = document.querySelector('.currency-trigger');
    expect(trigger.textContent).toContain('Select currency');
    expect(trigger.getAttribute('aria-label')).toMatch(/no currency selected/i);
    expect(document.querySelector('[aria-selected="true"]')).toBeNull();
  });

  it('filters in real time and shows a no-results message', () => {
    CurrencySelector.render('selector', currencies, 'USD');
    const search = document.querySelector('.currency-search');
    search.value = 'yen';
    search.dispatchEvent(new Event('input'));
    expect(document.querySelectorAll('[role="option"]')).toHaveLength(1);
    expect(document.querySelector('[role="option"]').dataset.code).toBe('JPY');

    search.value = 'nothing';
    search.dispatchEvent(new Event('input'));
    expect(document.querySelector('.no-results').style.display).toBe('block');
  });

  it('opens, selects by mouse or keyboard, closes, and cleans up on rerender', () => {
    const onSelect = vi.fn();
    CurrencySelector.render('selector', currencies, 'USD', onSelect);
    const trigger = document.querySelector('.currency-trigger');
    trigger.click();
    expect(trigger.getAttribute('aria-expanded')).toBe('true');

    document.querySelector('[data-code="EUR"]').click();
    expect(onSelect).toHaveBeenCalledWith('EUR');
    expect(trigger.getAttribute('aria-expanded')).toBe('false');
    expect(trigger.textContent).toContain('EUR');

    trigger.dispatchEvent(new KeyboardEvent('keydown', { key: 'ArrowDown', bubbles: true }));
    const yen = document.querySelector('[data-code="JPY"]');
    yen.dispatchEvent(new KeyboardEvent('keydown', { key: 'Enter', bubbles: true }));
    expect(onSelect).toHaveBeenCalledWith('JPY');

    CurrencySelector.render('selector', currencies, 'JPY', onSelect);
    document.querySelector('.currency-trigger').click();
    document.getElementById('outside').click();
    expect(document.querySelector('.currency-dropdown').classList).not.toContain('open');
  });

  it('does nothing when its target container does not exist', () => {
    expect(() => CurrencySelector.render('missing', currencies, 'USD')).not.toThrow();
  });

  it('does not steal focus when an outside field is clicked', () => {
    CurrencySelector.render('selector', currencies, 'USD');
    const amount = document.getElementById('amount');
    amount.focus();
    amount.dispatchEvent(new MouseEvent('click', { bubbles: true }));
    expect(document.activeElement).toBe(amount);
  });
});
