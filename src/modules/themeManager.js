const THEME_KEY = 'cc_theme';
const DEFAULT_THEME = 'dark';

export const ThemeManager = {
  _current: DEFAULT_THEME,

  /**
   * Reads stored preference from localStorage; defaults to 'dark' if absent.
   * Applies data-theme attribute to <html> element.
   */
  init() {
    const stored = localStorage.getItem(THEME_KEY);
    this._current = (stored === 'light' || stored === 'dark') ? stored : DEFAULT_THEME;
    this._apply(this._current);
  },

  /**
   * Toggles between 'dark' and 'light'.
   * Persists to localStorage and applies data-theme to <html>.
   * @returns {'dark' | 'light'} the new mode
   */
  toggle() {
    this._current = this._current === 'dark' ? 'light' : 'dark';
    localStorage.setItem(THEME_KEY, this._current);
    this._apply(this._current);
    return this._current;
  },

  /**
   * Returns the current color mode string.
   * @returns {'dark' | 'light'}
   */
  getCurrent() {
    return this._current;
  },

  /**
   * Applies data-theme attribute to the <html> element.
   * @param {'dark' | 'light'} theme
   */
  _apply(theme) {
    document.documentElement.setAttribute('data-theme', theme);
    // Update the toggle button icon if it exists
    const toggleBtn = document.getElementById('theme-toggle');
    if (toggleBtn) {
      toggleBtn.setAttribute('aria-label', theme === 'dark' ? 'Switch to light mode' : 'Switch to dark mode');
      toggleBtn.textContent = theme === 'dark' ? '☼  Light' : '◐  Dark';
    }
  }
};
