# Implementation Plan: Currency Converter App

## Overview

Build a zero-dependency (no bundler, no package manager) single-page currency converter using vanilla HTML/CSS/JS. Implementation proceeds in layers: project scaffold → CSS system → core JS modules → UI wiring → testing. All third-party libraries (jsPDF, jspdf-autotable, fast-check) are loaded via CDN. Vitest + jsdom is used for unit and property-based tests.

---

## Tasks

- [x] 1. Scaffold project structure and configuration
  - [x] 1.1 Create the directory tree and stub files
    - Create `index.html`, `src/modules/`, `src/main.js`, `src/currencies.js`, `styles/`, `tests/` directories
    - Add stub `.js` files for all 7 modules: `exchangeRateProvider.js`, `converter.js`, `currencySelector.js`, `historyManager.js`, `pdfExporter.js`, `themeManager.js`, `animator.js`
    - Add stub test files: `converter.test.js`, `validator.test.js`, `exchangeRateProvider.test.js`, `historyManager.test.js`, `pdfExporter.test.js`, `currencySelector.test.js`, `themeManager.test.js`
    - _Requirements: 1.1, 2.1, 3.1, 4.1, 5.1_

  - [x] 1.2 Set up Vitest and fast-check for testing
    - Create `package.json` (devDependencies only — not bundled into the app) with `vitest`, `jsdom`, `fast-check`, `@vitest/coverage-v8`
    - Create `vitest.config.js` with `environment: 'jsdom'` and `globals: true`
    - Verify `npx vitest --run` executes without errors on empty test stubs
    - _Requirements: All (test infrastructure)_

- [x] 2. Build the CSS design system
  - [x] 2.1 Implement `styles/base.css` — reset and design tokens
    - CSS reset (box-sizing, margin, padding)
    - CSS custom properties for spacing, border-radius, font sizes, z-index layers
    - Font import link for Inter/Poppins from Google Fonts
    - Body min-font-size ≥ 14px
    - _Requirements: 5.4_

  - [x] 2.2 Implement `styles/theme.css` — dark/light color tokens and glassmorphism
    - `:root[data-theme="dark"]` and `:root[data-theme="light"]` blocks with full color token sets
    - Glassmorphism card: `background: rgba(...)` in 10–40% opacity range, `backdrop-filter: blur(...)`, border at 20–60% opacity
    - Ensure all text/background token pairs meet WCAG 4.5:1 contrast in both modes
    - _Requirements: 5.2, 5.5, 5.6, 5.7_

  - [x] 2.3 Implement `styles/layout.css` — responsive grid and flex
    - Single-column mobile layout at 320px; centered card layout from 768px upward; max-width container for 1440px+
    - No horizontal scrolling at any viewport 320–2560px
    - _Requirements: 5.3_

  - [x] 2.4 Implement `styles/animations.css` — keyframes and reduced-motion
    - Keyframes: `fadeInUp` (panel intro), `resultFlip` (fade-through), `swapRotate` (180° rotation), `historySlideIn`
    - Hover/focus scale transition (`transform: scale(1.05)`, duration ≤ 150ms)
    - `@media (prefers-reduced-motion: reduce)` block that sets all animation/transition durations to 0ms
    - _Requirements: 6.1, 6.2, 6.3, 6.4, 6.5, 6.6_

  - [x] 2.5 Implement `styles/components.css` — buttons, inputs, selects, history panel
    - Style `.converter-card`, `.amount-input`, `.currency-select`, `.swap-btn`, `.result-display`, `.history-panel`, `.history-row`, `.export-btn`, `.clear-btn`
    - Visible focus rings: ≥ 2px width, ≥ 3:1 contrast against background
    - Error state styling for inline validation messages
    - _Requirements: 5.4, 8.3, 8.4_

- [x] 3. Implement `src/currencies.js` — static currency list
  - [x] 3.1 Define the `CURRENCIES` constant
    - Export a `CURRENCIES` array of 160 `{ code, name, flag }` objects covering all open.er-api.com supported currencies
    - All codes must match `/^[A-Z]{3}$/` and all names must be non-empty strings
    - _Requirements: 1.1, 1.4_

  - [x]* 3.2 Write property test for currency list structure (Property 2)
    - **Property 2: Currency list completeness and structure**
    - **Validates: Requirement 1.4**
    - For every entry in `CURRENCIES`, assert `code` matches `/^[A-Z]{3}$/` and `name` is a non-empty string

- [x] 4. Implement `src/modules/converter.js` — pure conversion logic
  - [x] 4.1 Implement `Converter.validate(amount)`
    - Return `{ valid: false, message }` for: empty/non-numeric, ≤ 0, > 999_999_999_999
    - Return `{ valid: true, value: number }` for all other positive finite numbers
    - _Requirements: 1.6, 1.7, 1.8_

  - [x]* 4.2 Write property test for input validation (Property 4)
    - **Property 4: Input validation rejects all invalid amounts**
    - **Validates: Requirements 1.6, 1.7, 1.8**
    - Use `fc.oneof(fc.constant(''), fc.string(), fc.integer({ max: 0 }).map(String), fc.double({ min: 1e12 }).map(String))` to generate invalid inputs

  - [x] 4.3 Implement `Converter.compute(amount, fromRate, toRate)`
    - Return `parseFloat((amount * (toRate / fromRate)).toFixed(4))`
    - _Requirements: 1.2_

  - [x]* 4.4 Write property test for conversion arithmetic precision (Property 1)
    - **Property 1: Conversion arithmetic precision**
    - **Validates: Requirement 1.2**
    - Use `fc.float({ min: 0.01, max: 1e9 })` for amount and both rates; assert result equals `parseFloat((amount * (rateTo / rateFrom)).toFixed(4))`

  - [x] 4.5 Implement `Converter.convert(amount, from, to, rates)`
    - Compose `validate` → `compute`; return `ConversionResult`
    - _Requirements: 1.2, 1.3_

- [x] 5. Implement `src/modules/exchangeRateProvider.js` — rate fetching and caching
  - [x] 5.1 Implement `ExchangeRateProvider.isCacheValid(cachedAt, now)`
    - Return `true` iff `(now - cachedAt) < 3_600_000`
    - _Requirements: 2.2, 2.3_

  - [x]* 5.2 Write property test for cache validity logic (Property 5)
    - **Property 5: Cache validity is determined solely by age**
    - **Validates: Requirements 2.2, 2.3**
    - Use `fc.integer()` for `cachedAt` and `now`; assert return value is `(now - cachedAt) < 3_600_000`

  - [x] 5.3 Implement `ExchangeRateProvider.init()` and `getRate()`
    - On init: check `localStorage` key `er_cache`; if valid use it, else fetch `https://open.er-api.com/v6/latest/USD`
    - On successful fetch: write cache object `{ base, rates, cachedAt: Date.now(), lastUpdated }` to `localStorage`
    - `getRate(from, to)`: return `rates[to] / rates[from]` using USD pivot
    - Handle missing `rates` key in API response as a fetch failure
    - _Requirements: 2.1, 2.2, 2.3, 2.6_

  - [x] 5.4 Implement `ExchangeRateProvider.getLastUpdated()`
    - Read `lastUpdated` from cache; return ISO string or `null`
    - Implement `formatTimestamp(ts)` helper: return human-readable local date/time, never "Invalid Date"
    - _Requirements: 2.6, 2.7_

  - [x]* 5.5 Write property test for timestamp formatting (Property 6)
    - **Property 6: Timestamp formatting produces a valid date string**
    - **Validates: Requirement 2.7**
    - Use `fc.date()` mapped to ISO string; assert result is non-empty, contains no "Invalid Date", and contains the 4-digit year

  - [x] 5.6 Implement error-state handling in `ExchangeRateProvider`
    - If fetch fails + valid cache → resolve with stale data, set `staleCacheFlag = true`
    - If fetch fails + no cache → reject, set `noRatesFlag = true`
    - _Requirements: 2.4, 2.5_

- [x] 6. Implement `src/modules/historyManager.js` — localStorage history CRUD
  - [x] 6.1 Implement `HistoryManager.persist(records)` and `HistoryManager.load()`
    - `persist`: `JSON.stringify` to `localStorage` key `cc_history`; wrap in try/catch for quota errors
    - `load`: parse from `localStorage`; return `[]` on missing/corrupt data
    - _Requirements: 3.3_

  - [x]* 6.2 Write property test for history localStorage round-trip (Property 9)
    - **Property 9: History localStorage round-trip**
    - **Validates: Requirement 3.3**
    - Generate arbitrary arrays of `HistoryRecord`-shaped objects; assert `load(persist(records))` deeply equals the original list

  - [x] 6.3 Implement `HistoryManager.add(record)` and `HistoryManager.getAll()`
    - `add`: prepend record, trim to max 100 (oldest removed), call `persist`
    - `getAll`: `load()` then return slice of newest 50 for display
    - _Requirements: 3.1, 3.2, 3.7_

  - [x]* 6.4 Write property test for history append round-trip (Property 7)
    - **Property 7: History append round-trip**
    - **Validates: Requirement 3.1**
    - Start with empty store, add one record, assert `getAll()[0]` deeply equals the record

  - [x]* 6.5 Write property test for history display order and cap (Property 8)
    - **Property 8: History display order and cap**
    - **Validates: Requirement 3.2**
    - Generate 1–200 records with distinct ISO timestamps; assert `getAll()` returns `min(N, 50)` entries in descending timestamp order

  - [x] 6.6 Implement `HistoryManager.clear()`
    - Remove all records; call `persist([])`; return `[]`
    - _Requirements: 3.6_

  - [x]* 6.7 Write property test for clear history (Property 10)
    - **Property 10: Clear history produces empty store**
    - **Validates: Requirement 3.6**
    - Populate store with ≥1 record, call `clear()`, assert `getAll()` returns `[]`

  - [x]* 6.8 Write property test for history capacity invariant (Property 11)
    - **Property 11: History capacity invariant**
    - **Validates: Requirement 3.7**
    - Generate sequences of 1–200 `add` calls; assert `getAll()` never exceeds 100 and oldest records are discarded first

- [x] 7. Checkpoint — test core modules
  - Ensure all tests pass for `converter.js`, `exchangeRateProvider.js`, `historyManager.js`. Ask the user if questions arise.

- [x] 8. Implement `src/modules/currencySelector.js` — search and filter
  - [x] 8.1 Implement `CurrencySelector.filter(currencies, query)`
    - Return full list when `query === ''`; otherwise return entries where `code` or `name` contains query (case-insensitive)
    - _Requirements: 7.2, 7.4_

  - [x]* 8.2 Write property test for currency filter correctness (Property 14)
    - **Property 14: Currency filter correctness**
    - **Validates: Requirements 7.2, 7.4**
    - Generate arbitrary `Currency[]` and query strings; assert every returned entry satisfies the case-insensitive inclusion check; assert empty query returns full list

  - [x] 8.3 Implement `CurrencySelector.render(containerId, currencies, selectedCode)`
    - Render a `<ul>` of currency option items with `data-code` attributes inside the container
    - Include search `<input>` with `maxlength="100"` and appropriate `aria-label`
    - Show "No results found" message when filtered list is empty
    - _Requirements: 1.4, 7.1, 7.2, 7.3, 8.3_

- [x] 9. Implement `src/modules/pdfExporter.js` — PDF generation
  - [x] 9.1 Implement `PdfExporter.generateFilename(date)`
    - Return `currency-conversion-report-YYYY-MM-DD.pdf` using local year/month/day of `date`
    - _Requirements: 4.4_

  - [x]* 9.2 Write property test for PDF filename pattern (Property 12)
    - **Property 12: PDF filename matches date pattern**
    - **Validates: Requirement 4.4**
    - Use `fc.date()` as input; assert result matches `/^currency-conversion-report-\d{4}-\d{2}-\d{2}\.pdf$/` and the date portion matches local YYYY-MM-DD of the input

  - [x] 9.3 Implement `PdfExporter.export(currentConversion, history)`
    - Guard: if `window.jspdf` is undefined, show notification and return
    - Build jsPDF document: header (app name + generation timestamp), summary section, autotable with columns `#, Date/Time, From, Amount, To, Converted, Rate`
    - Trigger download via `doc.save(generateFilename(new Date()))`
    - Wrap entirely in try/catch; on error show dismissible error notification and do not trigger download
    - _Requirements: 4.2, 4.3, 4.5, 4.6_

- [x] 10. Implement `src/modules/themeManager.js` — dark/light mode
  - [x] 10.1 Implement `ThemeManager.init()`, `toggle()`, and `getCurrent()`
    - `init`: read `localStorage` key `cc_theme`; default to `'dark'` if absent; apply `data-theme` attribute to `<html>`
    - `toggle`: flip between `'dark'` and `'light'`; persist; apply attribute; return new mode
    - `getCurrent`: return current mode string
    - _Requirements: 5.5, 5.6_

  - [x]* 10.2 Write property test for theme toggle involution (Property 13)
    - **Property 13: Color mode toggle is an involution**
    - **Validates: Requirement 5.6**
    - For each initial mode in `['dark', 'light']`, call `toggle()` twice; assert mode and `localStorage` state are unchanged

- [x] 11. Implement `src/modules/animator.js` — animation orchestration
  - [x] 11.1 Implement `Animator.init()`
    - Detect `prefers-reduced-motion: reduce`; if detected add class `reduced-motion` to `<html>`
    - _Requirements: 6.6_

  - [x] 11.2 Implement `Animator.panelIntro()`, `resultFlip()`, `swapRotate()`, `historySlideIn()`
    - Each method adds a CSS animation class (defined in `animations.css`) to the target element
    - No-op when `reduced-motion` class is present on `<html>`
    - _Requirements: 6.1, 6.2, 6.4, 6.5_

- [x] 12. Build `index.html` — markup, CDN scripts, and landmark regions
  - [x] 12.1 Write the full HTML document
    - `<title>Currency Converter</title>`
    - Link all 5 CSS files in order: `base.css`, `theme.css`, `layout.css`, `animations.css`, `components.css`
    - CDN `<script>` tags for jsPDF and jspdf-autotable before closing `</body>`
    - Landmark structure: `<header>`, `<main>`, `<footer>` with attribution link to open.er-api.com
    - `aria-live="polite"` region for dynamic announcements
    - All inputs/buttons/selects have `aria-label` or associated `<label>` elements
    - _Requirements: 4.3, 8.2, 8.3, 8.5_

  - [x] 12.2 Add converter card markup
    - Amount `<input type="number">` with label, inline error `<span>` (hidden by default)
    - Source and target currency containers for `CurrencySelector.render()`
    - Swap `<button>` with swap icon and `aria-label="Swap currencies"`
    - Result display `<output>` element inside an `aria-live` region
    - `.rate-info-bar` for last-updated timestamp
    - _Requirements: 1.2, 1.4, 1.5, 1.6, 2.7, 8.2, 8.3_

  - [x] 12.3 Add history panel and export button markup
    - `.history-panel` with `<h2>`, history list `<ul>`, "Clear History" `<button>`, "Export PDF" `<button>` (hidden initially)
    - Empty-state message element (hidden when records exist)
    - _Requirements: 3.2, 3.5, 4.1_

- [x] 13. Implement `src/main.js` — app bootstrap and event wiring
  - [x] 13.1 Bootstrap the app on `DOMContentLoaded`
    - Call `ThemeManager.init()`, `Animator.init()`, `ExchangeRateProvider.init()`
    - On `ExchangeRateProvider.init()` resolve: populate currency selectors via `CurrencySelector.render()`, enable amount input
    - On reject (no cache + network fail): disable amount input, show error card
    - Display stale-cache notification if `staleCacheFlag` is set
    - _Requirements: 2.1, 2.4, 2.5, 5.5_

  - [x] 13.2 Wire conversion event handlers
    - `input` event on amount field validates state and enables the "Convert Currency" button only for valid values while leaving the result unchanged
    - Currency selector and swap events update form state without calculating automatically
    - "Convert Currency" click calls `Converter.convert()`, updates the result and `aria-live` region, plays `resultFlip`, and calls `HistoryManager.add()` on success
    - _Requirements: 1.2, 1.3, 3.1, 6.2, 8.2_

  - [x] 13.3 Wire swap, history, theme, and export handlers
    - Swap button `click`: exchange selector values, recompute, play `swapRotate` animation
    - History record `click`: populate form fields from record
    - "Clear History" `click`: call `HistoryManager.clear()`, re-render panel, show empty-state message
    - "Export PDF" `click`: call `PdfExporter.export()`, show/hide button based on history length
    - Theme toggle `click`: call `ThemeManager.toggle()`
    - History panel re-render: play `historySlideIn` on newly added row, display last-updated timestamp
    - _Requirements: 1.5, 3.4, 3.5, 3.6, 4.1, 5.6, 6.1, 6.4, 6.5_

- [x] 14. Checkpoint — integration smoke check
  - Ensure all unit and property tests pass (`npx vitest --run`). Ask the user if questions arise.

- [x] 15. Write integration and unit tests
  - [x]* 15.1 Write integration tests for ExchangeRateProvider (mocked fetch)
    - Mock `fetch` to verify: successful fetch stores rates in `localStorage` (Req 2.1)
    - Mock `fetch` to reject with valid cache: assert stale-cache flag set (Req 2.4)
    - Mock `fetch` to reject with no cache: assert noRatesFlag set (Req 2.5)
    - Mock successful fetch: assert `getLastUpdated()` returns ISO string (Req 2.6)

  - [x]* 15.2 Write unit tests for Converter edge cases
    - History record click populates form (Req 3.4)
    - Export PDF button appears after first conversion (Req 4.1)
    - PDF error notification shown when jsPDF throws (Req 4.6)
    - Dark mode is default when no preference stored (Req 5.5)

  - [x]* 15.3 Write accessibility unit tests
    - Assert `aria-live` region is updated on conversion (Req 8.2)
    - Assert `<title>` and landmark regions `<header>`, `<main>`, `<footer>` are present (Req 8.5)
    - Assert search input has `maxlength=100` (Req 7.1)

  - [x]* 15.4 Write property test for accessible labels (Property 15)
    - **Property 15: Accessible labels for all interactive elements**
    - **Validates: Requirement 8.3**
    - For each rendered page state, assert every `input, button, select, [role="button"], [role="combobox"]` has `aria-label`, `aria-labelledby`, or an associated `<label>` via `for`/`id`

  - [x]* 15.5 Write property test for swap involution (Property 3)
    - **Property 3: Swap is an involution**
    - **Validates: Requirement 1.5**
    - Generate arbitrary `(source, target)` currency code pairs; assert two consecutive swaps restore original pair and conversion result is unchanged

  - [x]* 15.6 Write integration test for jsPDF content (mocked)
    - Use `vi.spyOn` to assert `PdfExporter.export()` calls jsPDF with correct header, summary, and table columns (Req 4.5)

- [x] 16. Final checkpoint — full test suite
  - Run `npx vitest --run --coverage` and confirm all tests pass. Verify coverage ≥ 90% for `converter.js`, `historyManager.js`, `pdfExporter.js`, `exchangeRateProvider.js`, `currencySelector.js`. Ask the user if questions arise.

- [x] 17. Refactor into a routed application shell
  - [x] 17.1 Add fixed header, accessible overlay drawer, backdrop/Escape closing, and hash-routed Home/History navigation
  - [x] 17.2 Center the converter-only Home view and add CSS-only crossfading view backgrounds
  - [x] 17.3 Build the dedicated History view with search, date range, pair filters, reset, clear, and export controls
  - [x] 17.4 Add separate record restore/details actions and on-demand Frankfurter historical trends with graceful fallback
  - [x] 17.5 Add stable `data-testid` selectors and navigation/history/provider test coverage
  - _Requirements: 9.1–9.8_

---

## Notes

- Tasks marked with `*` are optional and can be skipped for a faster MVP.
- Each task references specific requirements for traceability.
- CDN scripts (jsPDF, jspdf-autotable, fast-check) are never installed via npm — they are `<script>` tags in `index.html` or loaded in test setup.
- fast-check is loaded as a devDependency for Vitest; it does not need to be a CDN script for tests.
- All 15 correctness properties have a dedicated property-based test sub-task.
- The `package.json` / Vitest setup is for testing only; the app itself has zero build dependencies.
- Checkpoints at tasks 7 and 14 provide incremental validation milestones.
- Property tests run a minimum of 100 iterations each (fast-check default).

---

## Task Dependency Graph

```json
{
  "waves": [
    { "id": 0, "tasks": ["1.1", "1.2"] },
    { "id": 1, "tasks": ["2.1", "2.2", "2.3", "2.4", "2.5", "3.1"] },
    { "id": 2, "tasks": ["3.2", "4.1", "4.3"] },
    { "id": 3, "tasks": ["4.2", "4.4", "4.5", "5.1", "6.1"] },
    { "id": 4, "tasks": ["5.2", "5.3", "6.2", "6.3", "8.1", "9.1", "10.1"] },
    { "id": 5, "tasks": ["5.4", "5.5", "6.4", "6.5", "6.6", "6.7", "6.8", "8.2", "9.2", "10.2"] },
    { "id": 6, "tasks": ["5.6", "8.3", "9.3", "11.1"] },
    { "id": 7, "tasks": ["11.2", "12.1"] },
    { "id": 8, "tasks": ["12.2", "12.3"] },
    { "id": 9, "tasks": ["13.1"] },
    { "id": 10, "tasks": ["13.2", "13.3"] },
    { "id": 11, "tasks": ["15.1", "15.2", "15.3", "15.4", "15.5", "15.6"] }
  ]
}
```
