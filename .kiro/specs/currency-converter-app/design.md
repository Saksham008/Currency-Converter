# Design Document — Currency Converter App

## Overview

The Currency Converter App is a single-page web application (SPA) built entirely with HTML, CSS, and vanilla JavaScript. All computation, state management, and rendering happen inside the browser; there is no server, no build step, and no framework.

The application provides:
- Real-time currency conversion across 50+ currencies sourced from a free public API
- A visually stunning 2026-standard UI with glassmorphism aesthetics, an animated aurora background, and smooth micro-interactions
- Per-user conversion history stored in `localStorage` (up to 100 records)
- One-click PDF export of conversion results and history via **jsPDF + jspdf-autotable**
- Full keyboard accessibility and WCAG 2.1 AA compliance

The application shell uses two hash-routed views:
- `#/home` — a centered, conversion-only workspace
- `#/history` — a full-width searchable and filterable history workspace

A fixed header opens a JavaScript-controlled overlay drawer. Historical record details use `HistoricalRateProvider` to request a short trend from Frankfurter on demand; unsupported pairs fall back to the stored conversion rate without changing the existing history schema.

**Key design decisions:**
1. **Zero dependencies installed via package manager** — all third-party libraries are loaded from a CDN (`<script>` tags in HTML). This keeps deployment a single `index.html` file drag-and-drop.
2. **open.er-api.com** is the primary rate source (160+ currencies, no API key, daily refresh, attribution required). Frankfurter (`api.frankfurter.dev`) is not used as a fallback because it only covers ~33 currencies; instead, the app falls back to the most-recently cached rates when the network call fails.
3. **Module pattern** — each concern (converter, history, PDF, theme, animator) is a self-contained JavaScript IIFE or ES module object. No bundler needed; `type="module"` scripts are used to allow `import/export`.
4. **fast-check** (loaded via CDN) is the property-based testing library, paired with **Vitest** as the test runner for offline/CI testing.

---

## Architecture

```
index.html
├── <head>
│   ├── Google Fonts (Inter, Poppins)
│   ├── styles/
│   │   ├── base.css          — reset, CSS custom properties (tokens)
│   │   ├── theme.css         — dark/light mode, glassmorphism card
│   │   ├── layout.css        — responsive grid and flex layouts
│   │   ├── animations.css    — keyframes, transitions
│   │   └── components.css    — buttons, inputs, selects, history panel
│   └── CDN scripts (jsPDF, jspdf-autotable)
└── <body>
    ├── <header>              — app logo, theme toggle
    ├── <main>
    │   ├── .converter-card   — amount input, currency selectors, swap, result
    │   ├── .rate-info-bar    — last-updated timestamp, rate freshness notice
    │   └── .history-panel    — history list, clear/export controls
    └── <footer>              — attribution link (required by open.er-api.com)

src/
├── modules/
│   ├── exchangeRateProvider.js   — fetch, cache, serve rates
│   ├── converter.js              — pure arithmetic, validation
│   ├── currencySelector.js       — search/filter, rendering
│   ├── historyManager.js         — CRUD on localStorage history
│   ├── historicalRateProvider.js — on-demand Frankfurter trend data
│   ├── pdfExporter.js            — PDF generation via jsPDF
│   ├── themeManager.js           — dark/light toggle, persistence
│   └── animator.js               — JS-driven animations, reduced-motion
└── main.js                       — app bootstrap, event wiring

tests/
├── converter.test.js
├── validator.test.js
├── exchangeRateProvider.test.js
├── historyManager.test.js
├── pdfExporter.test.js
├── currencySelector.test.js
└── themeManager.test.js
```

### Data flow

```
User input
    │
    ▼
[validator]──invalid──► show inline error, stop
    │ valid
    ▼
[converter] ◄──rates── [exchangeRateProvider]
    │                         │
    │                    localStorage cache
    │
    ▼
[display result]
    │
    ▼
[historyManager] → localStorage
    │
    ▼
[historyPanel] re-render (slide-in animation)
    │
    ▼  (on "Export PDF")
[pdfExporter] → file download
```

---

## Components and Interfaces

### 1. `ExchangeRateProvider`

```js
ExchangeRateProvider = {
  // Loads rates from cache or network. Resolves to rate map or throws.
  async init(): Promise<void>,

  // Returns the rate of toCurrency relative to fromCurrency (both ISO codes).
  getRate(fromCurrency: string, toCurrency: string): number,

  // Returns ISO timestamp of last successful fetch, or null.
  getLastUpdated(): string | null,

  // Returns true if cached data is younger than 1 hour.
  isCacheValid(cachedAt: number, now: number): boolean,
}
```

**Cache schema in `localStorage` key `er_cache`:**
```json
{
  "base": "USD",
  "rates": { "EUR": 0.92, "GBP": 0.79, "...": "..." },
  "cachedAt": 1700000000000,
  "lastUpdated": "2024-11-14T10:00:00Z"
}
```

**API endpoint:** `https://open.er-api.com/v6/latest/USD`

**Response shape:**
```json
{
  "result": "success",
  "time_last_update_utc": "...",
  "rates": { "USD": 1, "EUR": 0.92, ... }
}
```

All conversions use USD as the pivot base: `result = amount × (rateTarget / rateSource)`.

---

### 2. `Converter`

```js
Converter = {
  // Validates input, computes conversion, returns result rounded to 4dp.
  convert(amount: string, from: string, to: string, rates: Record<string,number>): ConversionResult,

  // Pure validation function. Returns ValidationResult.
  validate(amount: string): ValidationResult,

  // Pure arithmetic. Returns number rounded to 4 decimal places.
  compute(amount: number, fromRate: number, toRate: number): number,
}

type ValidationResult =
  | { valid: true; value: number }
  | { valid: false; message: string }

type ConversionResult =
  | { success: true; result: number; rate: number }
  | { success: false; message: string }
```

---

### 3. `CurrencySelector`

```js
CurrencySelector = {
  // Renders the currency dropdown list given a search query.
  render(containerId: string, currencies: Currency[], selectedCode: string): void,

  // Pure filter function.
  filter(currencies: Currency[], query: string): Currency[],
}

type Currency = {
  code: string,   // ISO 4217 code, e.g. "USD"
  name: string,   // Full name, e.g. "United States Dollar"
  flag: string,   // Emoji flag, e.g. "🇺🇸"
}
```

The full currency list is a static `CURRENCIES` constant defined in `currencies.js` with 160 entries sourced from the open.er-api.com supported currencies list (covers the required 50+).

---

### 4. `HistoryManager`

```js
HistoryManager = {
  // Returns all stored records, newest first, capped at 50 for display.
  getAll(): HistoryRecord[],

  // Appends a record; trims to 100 max. Returns the new list.
  add(record: HistoryRecord): HistoryRecord[],

  // Removes all records. Returns empty array.
  clear(): HistoryRecord[],

  // Persists list to localStorage key "cc_history".
  persist(records: HistoryRecord[]): void,

  // Loads and deserializes records from localStorage.
  load(): HistoryRecord[],
}

type HistoryRecord = {
  id: string,           // crypto.randomUUID()
  amount: number,
  from: string,         // ISO code
  to: string,           // ISO code
  result: number,
  rate: number,
  timestamp: string,    // ISO 8601
}
```

---

### 5. `PdfExporter`

```js
PdfExporter = {
  // Generates and downloads PDF. Throws on failure.
  async export(currentConversion: ConversionResult | null, history: HistoryRecord[]): Promise<void>,

  // Pure filename generator.
  generateFilename(date: Date): string,
}
```

Filename format: `currency-conversion-report-YYYY-MM-DD.pdf`

PDF layout (using jsPDF + jspdf-autotable):
- Page header: App name + report generation timestamp
- Summary section: current conversion details
- Table: `#`, `Date/Time`, `From`, `Amount`, `To`, `Converted`, `Rate`

CDN:
```html
<script src="https://cdnjs.cloudflare.com/ajax/libs/jspdf/2.5.1/jspdf.umd.min.js"></script>
<script src="https://cdnjs.cloudflare.com/ajax/libs/jspdf-autotable/3.8.2/jspdf.plugin.autotable.min.js"></script>
```

---

### 6. `ThemeManager`

```js
ThemeManager = {
  // Reads localStorage for stored preference; defaults to 'dark'.
  init(): void,

  // Toggles between 'dark' and 'light'. Persists to localStorage key "cc_theme".
  toggle(): 'dark' | 'light',

  // Returns current theme.
  getCurrent(): 'dark' | 'light',
}
```

Theme is applied by toggling the `data-theme="dark"` / `data-theme="light"` attribute on `<html>`. All color tokens are CSS custom properties in `:root[data-theme="dark"]` and `:root[data-theme="light"]` blocks.

---

### 7. `Animator`

```js
Animator = {
  // Checks prefers-reduced-motion. Applied globally once at init.
  init(): void,

  // Plays the panel intro animation.
  panelIntro(el: HTMLElement): void,

  // Plays the result-flip animation on a number element.
  resultFlip(el: HTMLElement): void,

  // Plays 180° rotation on the swap icon.
  swapRotate(el: HTMLElement): void,

  // Plays slide-in for a newly added history row.
  historySlideIn(el: HTMLElement): void,
}
```

When `prefers-reduced-motion: reduce` is detected, Animator sets a `reduced-motion` class on `<html>` and all CSS animations/transitions check for it via:
```css
@media (prefers-reduced-motion: reduce) {
  *, *::before, *::after {
    animation-duration: 0ms !important;
    transition-duration: 0ms !important;
  }
}
```

---

## Data Models

### Currency Entry
```js
{
  code: "EUR",           // string — ISO 4217
  name: "Euro",          // string — full English name
  flag: "🇪🇺"           // string — emoji flag (cosmetic only)
}
```

### History Record
```js
{
  id: "uuid-v4",
  amount: 100,
  from: "USD",
  to: "EUR",
  result: 92.3456,
  rate: 0.9235,
  timestamp: "2024-11-14T10:23:45.000Z"
}
```

### Exchange Rate Cache (localStorage key: `er_cache`)
```js
{
  base: "USD",
  rates: { USD: 1, EUR: 0.92, GBP: 0.79 /* 160+ entries */ },
  cachedAt: 1700000000000,   // Date.now() at fetch time
  lastUpdated: "2024-11-14T10:00:00Z"
}
```

### Theme Preference (localStorage key: `cc_theme`)
```
"dark" | "light"
```

### History Store (localStorage key: `cc_history`)
```json
[HistoryRecord, HistoryRecord, ...]   // max 100 entries, newest first
```

---

## Correctness Properties

*A property is a characteristic or behavior that should hold true across all valid executions of a system — essentially, a formal statement about what the system should do. Properties serve as the bridge between human-readable specifications and machine-verifiable correctness guarantees.*

---

### Property 1: Conversion arithmetic precision

*For any* positive finite number `amount` and any two valid ISO currency codes `from` and `to` with known rates, `Converter.compute(amount, rateFrom, rateTo)` shall return a number that, when formatted to 4 decimal places, is equal to `parseFloat((amount * (rateTo / rateFrom)).toFixed(4))`.

**Validates: Requirement 1.2**

---

### Property 2: Currency list completeness and structure

*For any* entry in the `CURRENCIES` constant, that entry shall have a non-empty `code` string (matching `/^[A-Z]{3}$/`) and a non-empty `name` string.

**Validates: Requirement 1.4**

---

### Property 3: Swap is an involution

*For any* pair `(source, target)` of currency codes, applying the swap operation twice shall return the pair to its original `(source, target)` state, and the computed conversion result after two swaps shall equal the original result.

**Validates: Requirement 1.5**

---

### Property 4: Input validation rejects all invalid amounts

*For any* string that is empty, contains non-numeric characters, is parseable as a number ≤ 0, or is parseable as a number > 999,999,999,999, `Converter.validate(input)` shall return `{ valid: false }` and shall not produce a conversion output.

**Validates: Requirements 1.6, 1.7, 1.8**

---

### Property 5: Cache validity is determined solely by age

*For any* integer `cachedAt` (milliseconds since epoch) and integer `now`, `ExchangeRateProvider.isCacheValid(cachedAt, now)` shall return `true` if and only if `(now - cachedAt) < 3_600_000` (i.e., less than one hour). For all other values it shall return `false`.

**Validates: Requirements 2.2, 2.3**

---

### Property 6: Timestamp formatting produces a valid date string

*For any* valid ISO 8601 timestamp string `ts`, `formatTimestamp(ts)` shall return a non-empty string that does not contain "Invalid Date" and that contains at minimum the 4-digit year present in `ts`.

**Validates: Requirement 2.7**

---

### Property 7: History append round-trip

*For any* valid `HistoryRecord`, after calling `HistoryManager.add(record)` on an initially empty history store, `HistoryManager.getAll()` shall return a list whose first element deeply equals the appended record in all fields (`id`, `amount`, `from`, `to`, `result`, `rate`, `timestamp`).

**Validates: Requirement 3.1**

---

### Property 8: History display order and cap

*For any* list of `N` `HistoryRecord` objects with distinct timestamps, the list returned for display shall contain exactly `min(N, 50)` entries and shall be ordered such that each record's `timestamp` is greater than or equal to the timestamp of the following record (newest first).

**Validates: Requirement 3.2**

---

### Property 9: History localStorage round-trip

*For any* list of `HistoryRecord` objects, after serializing via `HistoryManager.persist(records)` and deserializing via `HistoryManager.load()`, the resulting list shall deeply equal the original list.

**Validates: Requirement 3.3**

---

### Property 10: Clear history produces empty store

*For any* non-empty list of history records persisted in localStorage, after calling `HistoryManager.clear()`, `HistoryManager.getAll()` shall return an empty array.

**Validates: Requirement 3.6**

---

### Property 11: History capacity invariant

*For any* sequence of `add` operations (including sequences longer than 100), the number of records returned by `HistoryManager.getAll()` shall never exceed 100, and when trimming occurs the discarded records shall be the oldest ones (lowest `timestamp` values).

**Validates: Requirement 3.7**

---

### Property 12: PDF filename matches date pattern

*For any* `Date` object `d`, `PdfExporter.generateFilename(d)` shall return a string matching the regular expression `/^currency-conversion-report-\d{4}-\d{2}-\d{2}\.pdf$/`, and the YYYY-MM-DD portion shall exactly match the zero-padded local year, month, and day of `d`.

**Validates: Requirement 4.4**

---

### Property 13: Color mode toggle is an involution

*For any* initial color mode `m ∈ { 'dark', 'light' }`, calling `ThemeManager.toggle()` twice shall leave the current mode unchanged and shall leave `localStorage` in the same state as before the two toggles.

**Validates: Requirement 5.6**

---

### Property 14: Currency filter correctness

*For any* list of `Currency` objects and any non-null query string `q`, `CurrencySelector.filter(currencies, q)` shall return only entries where `entry.code.toLowerCase().includes(q.toLowerCase())` or `entry.name.toLowerCase().includes(q.toLowerCase())` is true. When `q` is the empty string, the function shall return the entire list unchanged.

**Validates: Requirements 7.2, 7.4**

---

### Property 15: Accessible labels for all interactive elements

*For any* rendered page state, every element matching the selector `input, button, select, [role="button"], [role="combobox"]` shall have either an `aria-label` attribute, an `aria-labelledby` attribute pointing to a non-empty element, or an associated `<label>` element linked via `for`/`id`.

**Validates: Requirement 8.3**

---

## Error Handling

| Scenario | Detection | Response |
|---|---|---|
| API fetch fails, cache valid | `fetch` rejects or response.ok === false | Use cached rates; show dismissible yellow banner: "Rates may be outdated — using cached data from [timestamp]" |
| API fetch fails, no cache | Same + cache absent/null | Disable amount input; show red error card: "Exchange rates unavailable. Check your connection and refresh." |
| PDF generation throws | try/catch around jsPDF calls | Show dismissible red notification: "PDF export failed: [error.message]". No download triggered. |
| Invalid user input | `Converter.validate()` returns false | Show inline red helper text below the amount field. No conversion computed. |
| API returns unexpected shape | Response parsed but `rates` key absent | Treat as a failed fetch (follow API-fail path above) |
| localStorage quota exceeded | try/catch around `localStorage.setItem` | Log warning to console; degrade gracefully (in-memory only for that session) |
| CDN script load failure (jsPDF) | `window.jspdf` undefined when Export PDF clicked | Show notification: "PDF library failed to load. Check your internet connection." |

All user-facing error messages are injected into an `aria-live="polite"` region so screen readers announce them without focus shift.

---

## Testing Strategy

### Test runner and tooling

| Tool | Purpose |
|---|---|
| **Vitest** (v1.x) | Unit + property test runner |
| **fast-check** (v3.x) | Property-based test generation (min. 100 iterations per property) |
| **jsdom** (via Vitest) | DOM environment for component tests |
| **axe-core** | Accessibility audit in unit tests |

No browser automation is required for unit and property tests. Manual + Puppeteer smoke tests cover visual and CSS animation requirements.

### Property-based tests

Each correctness property defined above has a corresponding property-based test. Configuration:

```js
// vitest.config.js
export default {
  test: {
    environment: 'jsdom',
    globals: true,
  }
}
```

Every property test is tagged with:

```js
// Feature: currency-converter-app, Property N: <property text>
it.prop([fc.float({ min: 0.01, max: 1e9 }), fc.float({ min: 0.01 }), fc.float({ min: 0.01 })])(
  'Property 1: Conversion arithmetic precision',
  (amount, rateFrom, rateTo) => { ... }
)
```

Minimum **100 iterations** per property test (fast-check default is 100; kept at default).

### Unit / example-based tests

Cover specific scenarios not suited for PBT:

- History record click populates the form (Req 3.4)
- Export PDF button appears after first conversion (Req 4.1)
- PDF error notification shown when jsPDF throws (Req 4.6)
- Dark mode is default when no preference stored (Req 5.5)
- Heading font-size hierarchy (Req 5.4)
- `aria-live` region updated on conversion (Req 8.2)
- `<title>` and landmark regions present (Req 8.5)
- Search input has `maxlength=100` (Req 7.1)

### Integration tests (mocked)

Use `vi.mock` / `vi.spyOn` for:

- API fetch succeeds → rates stored in localStorage (Req 2.1)
- API fetch fails, valid cache → stale-cache notification shown (Req 2.4)
- API fetch fails, no cache → input disabled (Req 2.5)
- After successful fetch → timestamp saved (Req 2.6)
- jsPDF is called with correct content sections (Req 4.5)

### Smoke / manual tests

- Viewport responsiveness: 320px, 768px, 1440px, 2560px (Req 5.3)
- Animated aurora background visible and contrasting (Req 5.1)
- Glassmorphism card opacity in range (Req 5.2)
- All animation timings within spec (Req 6.1–6.5)
- `prefers-reduced-motion` disables motion (Req 6.6)
- Keyboard navigation top-to-bottom (Req 8.1)
- Focus ring contrast ≥ 3:1 (Req 8.4)
- WCAG 2.1 AA via axe DevTools browser extension (Req 5.7)

### Coverage target

Core logic modules (`converter.js`, `historyManager.js`, `pdfExporter.js`, `exchangeRateProvider.js`, `currencySelector.js`) target ≥ 90% statement coverage. UI and animation modules are excluded from coverage requirements.
