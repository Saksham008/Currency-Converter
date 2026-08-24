# Requirements Document

## Introduction

A client-side currency converter web application built with HTML, CSS, and JavaScript. The application provides real-time (or cached) currency conversion across 50+ currencies, a visually stunning 2026-standard UI with smooth animations, per-session conversion history, and a downloadable PDF export of conversion data. No backend framework or server is required — all logic runs in the browser.

---

## Glossary

- **App**: The currency converter single-page web application.
- **User**: A person interacting with the App in a web browser.
- **Converter**: The core module that performs currency arithmetic and applies exchange rates.
- **Currency_Selector**: The UI component that allows the User to pick a source and target currency from a list of 50+ options.
- **Exchange_Rate_Provider**: The module responsible for fetching, caching, and serving exchange rate data (via a free public API such as ExchangeRate-API or Frankfurter).
- **History_Manager**: The module that stores and retrieves past conversion records within the current browser session (using `sessionStorage` or `localStorage`).
- **History_Panel**: The UI component that displays the User's past conversions.
- **PDF_Exporter**: The module that generates and triggers a download of a PDF report containing conversion data and history.
- **Animator**: The CSS/JS layer responsible for transitions, micro-interactions, and motion effects.
- **Theme**: The visual design layer including background, typography, color palette, and glassmorphism/neumorphism styling.

---

## Requirements

### Requirement 1: Core Currency Conversion

**User Story:** As a User, I want to enter an amount, select source and target currencies, and explicitly start conversion so that I stay in control of when results are created.

#### Acceptance Criteria

1. THE Converter SHALL support conversion between a minimum of 50 distinct currencies.
2. WHEN the User enters a valid numeric amount and exchange rates are available, THE App SHALL enable the "Convert Currency" button without calculating automatically. WHEN the User activates that button, THE Converter SHALL display the result rounded to 4 decimal places and append the successful conversion to history.
3. WHEN the User changes the source or target currency via the Currency_Selector, THE App SHALL wait for the User to activate the "Convert Currency" button before displaying a result.
4. THE Currency_Selector SHALL present currencies identified by their ISO 4217 code (e.g., USD, EUR, GBP) and their full name (e.g., United States Dollar).
5. THE App SHALL provide a swap button that exchanges the source and target currency selections. WHEN the swap button is clicked, THE App SHALL exchange the selections and wait for the User to activate the "Convert Currency" button.
6. IF the User enters a non-numeric value or leaves the amount field empty while a source and target currency are selected, THEN THE Converter SHALL display an inline validation message stating that a valid number is required and SHALL NOT perform a conversion calculation.
7. IF the User enters a value less than or equal to zero, THEN THE Converter SHALL display an inline validation message stating that the amount must be a positive number and SHALL NOT perform a conversion calculation.
8. IF the User enters a numeric value greater than 999,999,999,999 (one trillion minus one), THEN THE Converter SHALL display an inline validation message stating that the amount exceeds the maximum allowed value.

---

### Requirement 2: Exchange Rate Data

**User Story:** As a User, I want the app to use up-to-date exchange rates, so that my conversions are accurate and trustworthy.

#### Acceptance Criteria

1. WHEN the App loads AND no valid cached exchange rate data exists, THE Exchange_Rate_Provider SHALL fetch the latest exchange rates from the configured public API endpoint.
2. IF valid cached exchange rate data exists in `localStorage` and is less than 1 hour old, THEN THE Exchange_Rate_Provider SHALL use the cached data without making a new network request.
3. IF cached exchange rate data exists but is 1 hour old or older, THEN THE Exchange_Rate_Provider SHALL fetch fresh rates from the API and update the cache.
4. IF the API request fails (network error or non-200 response) and valid cached data exists, THEN THE Exchange_Rate_Provider SHALL use the cached rates and SHALL display a dismissible notification that remains visible without disabling the conversion input, indicating that displayed rates may not reflect current market values.
5. IF no cached rates exist and the API request fails, THEN THE Exchange_Rate_Provider SHALL display an error message stating that exchange rates are unavailable and SHALL disable the conversion input until rates are successfully fetched.
6. THE Exchange_Rate_Provider SHALL record the date and time of the last successful rate fetch.
7. THE App SHALL display the timestamp of the last successful rate fetch in a human-readable format showing the date, hour, and minute in the User's local timezone so the User can verify rate freshness.

---

### Requirement 3: Conversion History

**User Story:** As a User, I want to see a record of my past conversions during my session, so that I can refer back to previous results without re-entering data.

#### Acceptance Criteria

1. WHEN the User performs a successful conversion, THE History_Manager SHALL append a history record containing the input amount, source currency code, target currency code, converted amount, applied exchange rate, and the date and time of the conversion.
2. THE History_Panel SHALL display the most recent 50 history records, ordered from newest to oldest.
3. THE History_Manager SHALL persist history records in `localStorage` so that records survive page refresh and browser restarts.
4. WHEN the User clicks a history record in the History_Panel, THE App SHALL populate the conversion form with the source currency, target currency, and amount from that record.
5. THE App SHALL provide a "Clear History" button that is always present in the History_Panel.
6. WHEN the "Clear History" button is clicked, THE History_Manager SHALL remove all stored history records and THE History_Panel SHALL display a message indicating no history records exist.
7. IF the history store contains more than 100 records, THEN THE History_Manager SHALL remove the oldest records to maintain a maximum of 100 records.

---

### Requirement 4: PDF Export

**User Story:** As a User, I want to download a PDF report of my conversion and history, so that I can save or share the data offline.

#### Acceptance Criteria

1. IF at least one conversion has been performed, THEN THE App SHALL display an "Export PDF" button.
2. WHEN the User clicks "Export PDF", THE PDF_Exporter SHALL generate a PDF document containing the current conversion result (amount, source currency, target currency, rate, timestamp) and the full conversion history list.
3. THE PDF_Exporter SHALL use a client-side JavaScript library (e.g., jsPDF) to generate the PDF entirely in the browser without transmitting data to any server.
4. WHEN the PDF is generated, THE PDF_Exporter SHALL trigger a browser file download with the filename `currency-conversion-report-{YYYY-MM-DD}.pdf`, where the date reflects the User's local device date at the time of generation.
5. THE PDF report SHALL include the App name, report generation timestamp, a summary section, and a tabular history section with columns: #, Date/Time, From, Amount, To, Converted Amount, Rate.
6. IF the PDF generation fails for any reason, THEN THE PDF_Exporter SHALL display an error notification indicating the nature of the failure and SHALL NOT trigger a partial file download.

---

### Requirement 5: UI Design and Visual Quality

**User Story:** As a User, I want the application to look visually stunning with 2026 design standards, so that using it feels modern and enjoyable.

#### Acceptance Criteria

1. THE Theme SHALL apply a full-viewport animated background (e.g., animated gradient mesh, particle field, or aurora-style animation). WHEN text is overlaid on the background, the color contrast ratio between the text and the background region directly behind it SHALL be at least 4.5:1.
2. THE Theme SHALL use a glassmorphism or frosted-glass card design for the converter panel, with a semi-transparent background opacity between 10% and 40% and a border opacity between 20% and 60%.
3. THE Theme SHALL adapt the layout for viewport widths from 320px to 2560px without horizontal scrolling or overlapping elements.
4. THE Theme SHALL implement a typographic hierarchy where each heading level is at least 20% larger than the level below it, using a modern sans-serif web font (e.g., Inter, Poppins, or equivalent), with font sizes no smaller than 14px for body text.
5. IF no stored color mode preference exists, THEN THE Theme SHALL default to dark mode.
6. WHEN the User toggles the color mode, THE App SHALL persist the selected mode in `localStorage` and apply it immediately without a page reload.
7. THE Theme SHALL maintain a color contrast ratio of at least 4.5:1 for all text against its immediate background in both light and dark modes, in compliance with WCAG 2.1 AA.

---

### Requirement 6: Animations and Micro-Interactions

**User Story:** As a User, I want smooth, purposeful animations throughout the app, so that interactions feel fluid and satisfying.

#### Acceptance Criteria

1. WHEN the page first loads, THE Animator SHALL apply a fade-in combined with a translate-up animation (from 16px below to final position, duration ≤ 600ms) to the converter panel.
2. WHEN the conversion result updates, THE Animator SHALL apply a number-flip or fade-through transition (duration ≤ 300ms) to the result display element so the change is visually apparent.
3. WHEN the User hovers over or focuses an interactive element (button, input, select), THE Animator SHALL apply a background-color or border change that is visually distinct from the resting state, and a scale transition from 1.0 to 1.05 (duration ≤ 150ms).
4. WHEN the swap button is clicked, THE Animator SHALL apply a 180-degree rotation animation to the swap icon (duration ≤ 300ms).
5. WHEN a new history record is added to the History_Panel, THE Animator SHALL apply a slide-in animation from the top edge of the record's final position (duration ≤ 250ms).
6. WHEN the User has enabled the `prefers-reduced-motion` media query, THE Animator SHALL disable all motion-based animations (translate, rotate, slide) and SHALL reduce all remaining non-motion animations to an instantaneous opacity change (duration ≤ 0ms), while keeping non-motion state changes such as focus ring and highlight color changes active.

---

### Requirement 7: Currency Search and Filtering

**User Story:** As a User, I want to search for a currency by name or code, so that I can quickly find it without scrolling through the full list.

#### Acceptance Criteria

1. THE Currency_Selector SHALL include a search/filter input field, capped at 100 characters, that filters the currency list in real-time as the User types.
2. WHEN the User triggers any input event (keystroke, paste, or autofill) in the Currency_Selector search field starting from the first character entered, THE Currency_Selector SHALL filter and display only currencies whose ISO code or full name contains the typed string (case-insensitive match) within 100ms.
3. IF the search input matches no currencies, THEN THE Currency_Selector SHALL replace the currency list with a "No results found" message.
4. WHEN the User clears the search field, THE Currency_Selector SHALL restore the full list of currencies.

---

### Requirement 8: Accessibility

**User Story:** As a User with assistive technology, I want the app to be navigable and operable without a mouse, so that I can use it effectively.

#### Acceptance Criteria

1. THE App SHALL ensure all interactive elements (inputs, buttons, selects) are reachable in a logical top-to-bottom, left-to-right tab order and are operable via keyboard Tab, Enter, and Space. Composite widgets (selects, radio groups) SHALL additionally support arrow-key navigation within the widget.
2. WHEN the conversion result or a status message changes, THE App SHALL announce the updated content to screen readers using an `aria-live="polite"` region.
3. THE App SHALL provide an `aria-label` or an associated `<label>` element for every interactive control so that screen readers identify the control's purpose without relying on visual context.
4. THE App SHALL provide visible focus indicators on all interactive elements such that the focus ring color has a minimum contrast ratio of 3:1 against the background immediately behind the element, and the focus indicator area is at least 2 CSS pixels wide.
5. THE App SHALL include a `<title>` element containing the app name and SHALL use landmark regions (`<main>`, `<header>`, `<section>`) to support screen reader navigation.

---

### Requirement 9: Application Navigation and History Insights

**User Story:** As a User, I want focused converter and history views so that I can complete conversions without clutter and analyze previous activity separately.

#### Acceptance Criteria

1. THE App SHALL provide a fixed header with an overlay navigation drawer that opens through JavaScript, closes on backdrop click or Escape, and maintains accurate ARIA state.
2. THE App SHALL expose hash-routed Home and History views while keeping the inactive view hidden and inert.
3. THE Home view SHALL center the converter card and SHALL NOT display conversion-history records.
4. THE History view SHALL provide search, From/To date, and currency-pair filters that can be combined and reset.
5. EACH history record SHALL provide separate controls to restore the conversion and expand additional details.
6. WHEN details are expanded, THE App SHALL request a short historical trend from Frankfurter and display a CSS-generated trend chart, or a meaningful fallback when the pair is unsupported or unavailable.
7. THE App SHALL crossfade between a CSS aurora background for Home and a CSS analytical grid background for History while respecting reduced-motion preferences.
8. ALL new interactive navigation, filtering, and detail controls SHALL have accessible labels and stable `data-testid` selectors.
