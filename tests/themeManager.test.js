import fc from 'fast-check';
import { ThemeManager } from '../src/modules/themeManager.js';

describe('ThemeManager', () => {
  beforeEach(() => {
    localStorage.clear();
    document.body.innerHTML = '<button id="theme-toggle"></button>';
    document.documentElement.removeAttribute('data-theme');
  });

  it('defaults to dark mode when no valid preference exists', () => {
    ThemeManager.init();
    expect(ThemeManager.getCurrent()).toBe('dark');
    expect(document.documentElement.dataset.theme).toBe('dark');
    expect(document.getElementById('theme-toggle').getAttribute('aria-label')).toMatch(/light/i);
  });

  // Feature: currency-converter-app, Property 13: Color mode toggle is an involution
  it('returns to the initial mode after two toggles', () => {
    fc.assert(fc.property(fc.constantFrom('dark', 'light'), initial => {
      localStorage.setItem('cc_theme', initial);
      ThemeManager.init();
      ThemeManager.toggle();
      ThemeManager.toggle();
      expect(ThemeManager.getCurrent()).toBe(initial);
      expect(localStorage.getItem('cc_theme')).toBe(initial);
      expect(document.documentElement.dataset.theme).toBe(initial);
    }), { numRuns: 100 });
  });

  it('ignores invalid stored values', () => {
    localStorage.setItem('cc_theme', 'sepia');
    ThemeManager.init();
    expect(ThemeManager.getCurrent()).toBe('dark');
  });
});
