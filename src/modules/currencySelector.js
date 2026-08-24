/**
 * CurrencySelector module
 * Handles search/filter logic and dropdown rendering for currency selection.
 */
export const CurrencySelector = {

  /**
   * Filters a currencies array by a search query.
   * Matches against both ISO code and full name (case-insensitive).
   * Returns the full list when query is empty string.
   */
  filter(currencies, query) {
    if (!query || query.trim() === '') {
      return currencies;
    }
    const q = query.toLowerCase();
    return currencies.filter(
      c => c.code.toLowerCase().includes(q) || c.name.toLowerCase().includes(q)
    );
  },

  /**
   * Renders a custom currency selector dropdown inside the given container element.
   *
   * @param {string} containerId - ID of the container element
   * @param {Array<{code:string,name:string,flag:string}>} currencies
   * @param {string} selectedCode - ISO code of currently selected currency
   * @param {function(string):void} onSelect - callback when user picks a currency
   */
  render(containerId, currencies, selectedCode, onSelect) {
    const container = document.getElementById(containerId);
    if (!container) return;

    if (typeof container._currencySelectorCleanup === 'function') {
      container._currencySelectorCleanup();
    }

    const selected = currencies.find(c => c.code === selectedCode) || null;
    const selectorLabel = container.getAttribute('aria-label') || 'Currency';

    container.innerHTML = `
      <span class="currency-selector-label">${selectorLabel}</span>
      <div class="currency-selector-wrapper">
        <button
          type="button"
          class="currency-trigger"
          aria-haspopup="listbox"
          aria-expanded="false"
          aria-controls="${containerId}-list"
          aria-label="${selected
            ? `${selectorLabel}: ${selected.code} ${selected.name}`
            : `${selectorLabel}: no currency selected`}"
          id="${containerId}-trigger"
        >
          <span class="currency-flag" aria-hidden="true">${selected?.flag || ''}</span>
          <span class="currency-code">${selected?.code || ''}</span>
          <span class="currency-name">${selected?.name || 'Select currency'}</span>
          <span class="currency-chevron" aria-hidden="true">&#9662;</span>
        </button>

        <div
          class="currency-dropdown"
          id="${containerId}-dropdown"
        >
          <input
            type="text"
            class="currency-search"
            placeholder="Search currency..."
            maxlength="100"
            aria-label="Search currencies"
            autocomplete="off"
            spellcheck="false"
          />
          <ul
            class="currency-list"
            id="${containerId}-list"
            role="listbox"
            aria-label="${selectorLabel} options"
          ></ul>
          <div class="no-results" style="display:none">No results found</div>
        </div>
      </div>
    `;

    const wrapper     = container.querySelector('.currency-selector-wrapper');
    const trigger     = container.querySelector('.currency-trigger');
    const dropdown    = container.querySelector('.currency-dropdown');
    const searchInput = container.querySelector('.currency-search');
    const list        = container.querySelector('.currency-list');
    const noResults   = container.querySelector('.no-results');

    // ── Render list items ──────────────────────────────────────────────────
    const renderList = (items) => {
      list.innerHTML = '';
      if (items.length === 0) {
        noResults.style.display = 'block';
        return;
      }
      noResults.style.display = 'none';
      items.forEach(currency => {
        const li = document.createElement('li');
        li.className = 'currency-item' + (currency.code === selectedCode ? ' selected' : '');
        li.setAttribute('role', 'option');
        li.setAttribute('aria-selected', String(currency.code === selectedCode));
        li.setAttribute('data-code', currency.code);
        li.tabIndex = -1;
        li.innerHTML = `
          <span class="currency-flag" aria-hidden="true">${currency.flag}</span>
          <span class="currency-code">${currency.code}</span>
          <span class="currency-name">${currency.name}</span>
        `;
        li.addEventListener('click', () => selectCurrency(currency));
        li.addEventListener('keydown', (e) => {
          if (e.key === 'Enter' || e.key === ' ') {
            e.preventDefault();
            selectCurrency(currency);
          }
        });
        list.appendChild(li);
      });
    };

    // ── Select a currency ──────────────────────────────────────────────────
    const selectCurrency = (currency) => {
      selectedCode = currency.code;
      trigger.querySelector('.currency-flag').textContent = currency.flag;
      trigger.querySelector('.currency-code').textContent = currency.code;
      trigger.querySelector('.currency-name').textContent = currency.name;
      trigger.setAttribute('aria-label', `${selectorLabel}: ${currency.code} ${currency.name}`);
      closeDropdown();
      if (typeof onSelect === 'function') onSelect(currency.code);
    };

    // ── Open / close ───────────────────────────────────────────────────────
    const openDropdown = () => {
      dropdown.classList.add('open');
      trigger.setAttribute('aria-expanded', 'true');
      searchInput.value = '';
      renderList(currencies);
      searchInput.focus();
    };

    const closeDropdown = ({ returnFocus = true } = {}) => {
      if (!isOpen()) return;
      dropdown.classList.remove('open');
      trigger.setAttribute('aria-expanded', 'false');
      if (returnFocus) trigger.focus();
    };

    const isOpen = () => dropdown.classList.contains('open');

    // ── Events ─────────────────────────────────────────────────────────────
    trigger.addEventListener('click', () => isOpen() ? closeDropdown() : openDropdown());

    trigger.addEventListener('keydown', (e) => {
      if (e.key === 'Enter' || e.key === ' ' || e.key === 'ArrowDown') {
        e.preventDefault();
        openDropdown();
      }
    });

    // Real-time search (≤100ms per spec)
    searchInput.addEventListener('input', () => {
      const filtered = this.filter(currencies, searchInput.value);
      renderList(filtered);
    });

    // Close on outside click
    const handleOutsideClick = (e) => {
      if (!wrapper.contains(e.target)) closeDropdown({ returnFocus: false });
    };
    document.addEventListener('click', handleOutsideClick, { capture: true });
    container._currencySelectorCleanup = () => {
      document.removeEventListener('click', handleOutsideClick, { capture: true });
    };

    // Close on Escape
    dropdown.addEventListener('keydown', (e) => {
      if (e.key === 'Escape') {
        closeDropdown();
        return;
      }
      if (!['ArrowDown', 'ArrowUp', 'Home', 'End'].includes(e.key)) return;

      const options = [...list.querySelectorAll('[role="option"]')];
      if (options.length === 0) return;
      e.preventDefault();
      const currentIndex = options.indexOf(document.activeElement);
      let nextIndex;
      if (e.key === 'Home') nextIndex = 0;
      else if (e.key === 'End') nextIndex = options.length - 1;
      else if (e.key === 'ArrowUp') nextIndex = currentIndex <= 0 ? options.length - 1 : currentIndex - 1;
      else nextIndex = currentIndex >= options.length - 1 ? 0 : currentIndex + 1;
      options[nextIndex].focus();
    });

    // Initial render
    renderList(currencies);
  }
};
